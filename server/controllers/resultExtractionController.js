const mongoose = require('mongoose');

const Scrim = require('../models/Scrim');
const ScrimRegistration = require('../models/ScrimRegistration');
const PlayerProfile = require('../models/PlayerProfile');

const {
  isCloudinaryConfigured,
  cloudinaryRootFolder,
  uploadBuffer,
  resizedImageUrl
} = require('../config/cloudinary');

const {
  applyResults,
  assertCanSubmitResults,
  RESULT_ERRORS,
  calculatePoints
} = require('./scrimResultsController');

const { readResultScreenshots } = require('../utils/resultScreenshotReader');
const { buildRoster, fuzzyMatchTeam } = require('../utils/resultMatcher');

const MAX_STORED_SCREENSHOTS = 30;

const CONFIDENCE_ORDER = { high: 3, medium: 2, low: 1 };

const READER_ERRORS = {
  AI_NOT_CONFIGURED: 503,
  AI_BUSY: 503,
  AI_BAD_REQUEST: 400,
  AI_REFUSED: 422,
  AI_FAILED: 502
};

function clampKills(team) {
  const playerSum = (team.players || [])
    .reduce((total, player) => total + (Number(player.kills) || 0), 0);

  let kills = Number.isInteger(team.totalKills) ? team.totalKills : 0;
  if (kills <= 0 && playerSum > 0) kills = playerSum;

  return Math.min(Math.max(kills, 0), 99);
}

function confidenceScore(value) {
  return CONFIDENCE_ORDER[value] || 1;
}

// Store screenshots on Cloudinary and build the image list for the
// reader. Falls back to sending the images inline when Cloudinary is
// not configured or the upload fails.
async function prepareImages(files, scrimId) {
  const warnings = [];

  if (isCloudinaryConfigured()) {
    try {
      const uploads = await Promise.all(
        files.map((file) =>
          uploadBuffer(file.buffer, {
            folder: `${cloudinaryRootFolder()}/results/${scrimId}`
          })
        )
      );

      return {
        stored: uploads.map((upload) => ({
          url: upload.secure_url,
          publicId: upload.public_id,
          uploadedAt: new Date()
        })),
        images: uploads.map((upload) => ({
          url: resizedImageUrl(upload.public_id)
        })),
        warnings
      };
    } catch (error) {
      console.error('Result screenshot upload failed:', error.message);
      warnings.push('Screenshots could not be saved to Cloudinary; they were read without saving.');
    }
  } else {
    warnings.push('Cloudinary is not configured, so screenshots were read but not saved.');
  }

  // Each reader checks its own size limits for inline images.
  return {
    stored: [],
    images: files.map((file) => ({
      buffer: file.buffer,
      mediaType: file.mimetype
    })),
    warnings
  };
}

// Turn the reader's rows into one proposed result per confirmed team.
function buildProposal(teams, roster) {
  const confirmedIds = new Set(roster.map((entry) => entry.registrationId));
  const matched = new Map();
  const leftovers = [];

  const ordered = [...teams].sort(
    (a, b) => confidenceScore(b.confidence) - confidenceScore(a.confidence)
  );

  const keep = (registrationId, team, matchedBy) => {
    const existing = matched.get(registrationId);
    const candidate = {
      registrationId,
      gameRank: Number.isInteger(team.rank) && team.rank > 0 ? team.rank : null,
      kills: clampKills(team),
      detectedName: team.teamName || (team.players || []).map((p) => p.name).join(', '),
      players: (team.players || []).map((player) => ({
        name: String(player.name || ''),
        kills: Number(player.kills) || 0
      })),
      confidence: ['high', 'medium', 'low'].includes(team.confidence) ? team.confidence : 'low',
      screenshot: team.screenshot || null,
      matchedBy
    };

    if (!existing) {
      matched.set(registrationId, candidate);
      return;
    }

    // The same team read twice (overlapping screenshots).
    if (existing.gameRank !== candidate.gameRank) {
      existing.confidence = 'low';
      existing.conflict = true;
    }
  };

  // First trust the AI's roster links, then fuzzy-match the rest.
  for (const team of ordered) {
    const id = typeof team.registrationId === 'string' ? team.registrationId : '';
    if (confirmedIds.has(id)) keep(id, team, 'ai');
    else leftovers.push(team);
  }

  const unmatched = [];

  for (const team of leftovers) {
    const id = fuzzyMatchTeam(team, roster, new Set(matched.keys()));
    if (id) {
      keep(id, team, 'name');
    } else {
      unmatched.push({
        rank: team.rank || null,
        teamName: team.teamName || '',
        players: team.players || [],
        kills: clampKills(team),
        screenshot: team.screenshot || null
      });
    }
  }

  const rows = [...matched.values()];
  const complete = rows.length === roster.length;
  const ranks = rows.map((row) => row.gameRank);
  const ranksUsable =
    ranks.every((rank) => rank !== null) &&
    new Set(ranks).size === ranks.length;

  if (complete && ranksUsable) {
    // Lobby ranks can skip numbers (e.g. an unregistered team), so
    // order by rank and number placements 1..N.
    rows
      .sort((a, b) => a.gameRank - b.gameRank)
      .forEach((row, index) => { row.placement = index + 1; });
  } else {
    const seen = new Set();
    for (const row of rows) {
      const rank = row.gameRank;
      if (rank && rank <= roster.length && !seen.has(rank)) {
        row.placement = rank;
        seen.add(rank);
      } else {
        row.placement = null;
      }
    }
  }

  const byId = new Map(rows.map((row) => [row.registrationId, row]));

  const results = roster.map((entry) => {
    const row = byId.get(entry.registrationId);

    if (!row) {
      return {
        registrationId: entry.registrationId,
        teamName: entry.teamName,
        slot: entry.slot,
        detected: false,
        placement: null,
        kills: null,
        points: null,
        confidence: null
      };
    }

    return {
      ...row,
      teamName: entry.teamName,
      slot: entry.slot,
      detected: true,
      points: row.placement ? calculatePoints(row.placement, row.kills) : null
    };
  });

  const ready =
    complete &&
    results.every((row) => row.placement !== null && row.confidence !== 'low');

  return { results, unmatched, complete, ready };
}

// @desc Read result screenshots and propose (or publish) results
// @route POST /api/scrims/:id/results/extract
// @access Private - scrim host only
exports.extractResultsFromScreenshots = async (req, res) => {
  const { id } = req.params;
  const files = Array.isArray(req.files) ? req.files : [];

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ success: false, message: 'Invalid scrim ID.' });
  }

  if (files.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Upload at least one result screenshot.'
    });
  }

  try {
    const scrim = await Scrim.findById(id);

    try {
      assertCanSubmitResults(scrim, req.user._id);
    } catch (error) {
      const [statusCode, message] = RESULT_ERRORS[error.message] || [400, 'Results cannot be submitted.'];
      return res.status(statusCode).json({ success: false, message });
    }

    const registrations = await ScrimRegistration.find({
      scrim: scrim._id,
      status: 'CONFIRMED'
    })
      .populate('players', 'username')
      .populate('squad', 'squadName')
      .sort({ slotNumber: 1 })
      .lean();

    if (registrations.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'There are no confirmed teams in this scrim.'
      });
    }

    // In-game names for this scrim's game help match screenshot rows.
    const playerIds = registrations.flatMap((registration) =>
      (registration.players || []).map((player) => player._id)
    );

    const profiles = await PlayerProfile.find({ user: { $in: playerIds } })
      .select('user games')
      .lean();

    const ignByUserId = new Map();
    for (const profile of profiles) {
      const gameProfile = (profile.games || []).find((item) => item.game === scrim.game);
      if (gameProfile?.inGameName) {
        ignByUserId.set(String(profile.user), gameProfile.inGameName);
      }
    }

    const roster = buildRoster(registrations, ignByUserId);
    const { stored, images, warnings } = await prepareImages(files, scrim._id);

    if (stored.length) {
      await Scrim.updateOne(
        { _id: scrim._id },
        // Keep only the latest screenshots so the list can't grow forever.
        { $push: { resultScreenshots: { $each: stored, $slice: -MAX_STORED_SCREENSHOTS } } }
      );
    }

    let reading;
    try {
      reading = await readResultScreenshots({
        images,
        roster,
        game: scrim.game,
        mode: scrim.mode
      });
    } catch (error) {
      const statusCode = READER_ERRORS[error.code];

      if (!statusCode) throw error;

      if (error.code !== 'AI_NOT_CONFIGURED') {
        console.error('Result reader error:', error.cause || error);
      }

      return res.status(statusCode).json({
        success: false,
        code: error.code,
        message: error.message,
        screenshots: stored.map((item) => item.url)
      });
    }

    const proposal = buildProposal(reading.teams, roster);

    let published = false;
    let leaderboard = [];
    let publishError = null;

    const wantsAutoPublish = String(req.body?.autoPublish) === 'true';
    const matchNumber = Number(req.body?.matchNumber) || 1;

    if (wantsAutoPublish && proposal.ready) {
      try {
        leaderboard = await applyResults(
          scrim._id,
          req.user._id,
          proposal.results.map((row) => ({
            registrationId: row.registrationId,
            placement: row.placement,
            kills: row.kills
          })),
          matchNumber
        );
        published = true;
      } catch (error) {
        if (!RESULT_ERRORS[error.message]) throw error;
        publishError = RESULT_ERRORS[error.message][1];
      }
    }

    let message;
    if (published) {
      message = 'All teams were read from the screenshots and the leaderboard is published.';
    } else if (proposal.ready) {
      message = 'All teams were read. Check the values and publish.';
    } else {
      const found = proposal.results.filter((row) => row.detected).length;
      message = `${found} of ${roster.length} teams were read. Fill or fix the highlighted rows, then publish.`;
    }

    return res.status(200).json({
      success: true,
      message,
      model: reading.model,
      notes: reading.notes,
      warnings,
      screenshots: stored.map((item) => item.url),
      complete: proposal.complete,
      ready: proposal.ready,
      results: proposal.results,
      unmatched: proposal.unmatched,
      published,
      publishError,
      matchNumber,
      final: published ? leaderboard.summary.final : false,
      leaderboard: [...leaderboard]
    });
  } catch (error) {
    if (error.statusCode && error.statusCode < 500) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }

    console.error('Extract Results Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error while reading result screenshots.'
    });
  }
};

// Exported for tests
exports.buildProposal = buildProposal;
