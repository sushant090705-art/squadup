const mongoose = require('mongoose');

const Scrim = require('../models/Scrim');
const ScrimRegistration = require('../models/ScrimRegistration');

const {
  computeScrimStatus
} = require('../utils/scrimStatus');
const events = require('../utils/notificationEvents');

// BMPS-style placement points
const PLACEMENT_POINTS = {
  1: 10,
  2: 6,
  3: 5,
  4: 4,
  5: 3,
  6: 2,
  7: 1,
  8: 1
};

const POINTS_PER_KILL = 1;

function calculatePoints(placement, kills) {
  return (PLACEMENT_POINTS[placement] || 0) +
    kills * POINTS_PER_KILL;
}

function getTeamName(row) {
  if (row.teamName) return row.teamName;
  if (row.squad?.squadName) return row.squad.squadName;

  return (row.players || [])
    .map((player) => player.username || 'Player')
    .join(' + ');
}

// Per-match rows; registrations saved before multi-match support only
// have totals, which count as match 1.
function matchRows(row) {
  if (row.matchResults?.length) {
    return [...row.matchResults].sort((a, b) => a.match - b.match);
  }
  if (row.placement != null) {
    return [{ match: 1, placement: row.placement, kills: row.kills, points: row.points }];
  }
  return [];
}

function sortAndFormatLeaderboard(rows) {
  rows.forEach((row) => {
    const matches = matchRows(row);
    row.matchesList = matches;
    row.winsCount = matches.filter((match) => match.placement === 1).length;
  });

  rows.sort((a, b) =>
    b.points - a.points ||
    b.winsCount - a.winsCount ||
    b.kills - a.kills ||
    a.placement - b.placement ||
    (a.slotNumber || Number.MAX_SAFE_INTEGER) -
      (b.slotNumber || Number.MAX_SAFE_INTEGER)
  );

  return rows.map((row, index) => ({
    rank: index + 1,
    registrationId: row._id,
    teamName: getTeamName(row),
    logoUrl: row.squad?.logo?.url || null,
    slotNumber: row.slotNumber,
    placement: row.placement,
    kills: row.kills,
    points: row.points,
    wins: row.winsCount,
    matchesPlayed: row.matchesList.length,
    matches: row.matchesList.map((match) => ({
      match: match.match,
      placement: match.placement,
      kills: match.kills,
      points: match.points
    })),
    players: (row.players || []).map((player) => ({
      _id: player._id,
      username: player.username,
      avatarUrl: player.avatar?.url || null
    }))
  }));
}

function scoredRegistrationsQuery(scrimId) {
  return ScrimRegistration.find({
    scrim: scrimId,
    status: 'CONFIRMED',
    placement: { $ne: null },
    kills: { $ne: null },
    points: { $ne: null }
  })
    .populate('players', 'username avatar')
    .populate('squad', 'squadName logo');
}

async function buildLeaderboard(scrimId) {
  const rows = await scoredRegistrationsQuery(scrimId).lean();
  return sortAndFormatLeaderboard(rows);
}

// Error code -> [HTTP status, message]
const RESULT_ERRORS = {
  SCRIM_NOT_FOUND: [404, 'Scrim not found.'],
  NOT_CREATOR: [403, 'Only the scrim host can submit results.'],
  SCRIM_CANCELLED: [400, 'Results cannot be submitted for a cancelled scrim.'],
  RESULTS_NOT_OPEN: [400, 'Results can only be submitted after the scrim starts.'],
  RESULTS_LOCKED: [400, 'Results are locked. They can only be corrected within 3 days of the scrim.'],
  NO_CONFIRMED_TEAMS: [400, 'There are no confirmed teams in this scrim.'],
  INCOMPLETE_RESULTS: [400, 'Submit a unique placement and kills for every confirmed team.'],
  INVALID_RESULT_REGISTRATION: [400, 'Every result must belong to a confirmed registration.'],
  INVALID_PLACEMENT: [400, 'Placement must be a unique whole number within the number of confirmed teams.'],
  INVALID_KILLS: [400, 'Kills must be a whole number between 0 and 99.'],
  DUPLICATE_REGISTRATION: [400, 'A team cannot appear twice in results.'],
  DUPLICATE_PLACEMENT: [400, 'Each team must have a unique placement.'],
  INVALID_MATCH: [400, 'Choose a valid match number for this scrim.']
};

// Throws an Error whose message is a RESULT_ERRORS key when the
// scrim cannot take results from this user right now.
function assertCanSubmitResults(scrim, userId) {
  if (!scrim) {
    throw new Error('SCRIM_NOT_FOUND');
  }

  if (!scrim.createdBy.equals(userId)) {
    throw new Error('NOT_CREATOR');
  }

  if (scrim.status === 'CANCELLED') {
    throw new Error('SCRIM_CANCELLED');
  }

  const effectiveStatus = computeScrimStatus(scrim);

  if (
    effectiveStatus !== 'IN_PROGRESS' &&
    scrim.status !== 'COMPLETED'
  ) {
    throw new Error('RESULTS_NOT_OPEN');
  }

  // Corrections are fine for a few days; after that the leaderboard and
  // player stats built from it stay put.
  if (Date.now() > new Date(scrim.startsAt).getTime() + RESULT_EDIT_WINDOW_MS) {
    throw new Error('RESULTS_LOCKED');
  }
}

const RESULT_EDIT_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

// Validate and save one match's results for every confirmed team, add
// them to each team's totals and return the new leaderboard. The scrim
// becomes COMPLETED once every match has results. Used by the manual
// results form and by screenshot auto-publish.
async function applyResults(scrimId, userId, results, matchNumber = 1) {
  const session = await mongoose.startSession();

  try {
    let leaderboard = [];
    let summary = null;
    let firstPublish = false;

    await session.withTransaction(async () => {
      const scrim = await Scrim.findById(scrimId).session(session);

      assertCanSubmitResults(scrim, userId);

      const matchCount = scrim.matchCount || 1;
      const match = Number(matchNumber);

      if (!Number.isInteger(match) || match < 1 || match > matchCount) {
        throw new Error('INVALID_MATCH');
      }

      const confirmedRegistrations = await ScrimRegistration.find({
        scrim: scrim._id,
        status: 'CONFIRMED'
      })
        .select('_id placement kills points matchResults')
        .session(session)
        .lean();

      if (confirmedRegistrations.length === 0) {
        throw new Error('NO_CONFIRMED_TEAMS');
      }

      if (results.length !== confirmedRegistrations.length) {
        throw new Error('INCOMPLETE_RESULTS');
      }

      const confirmedIds = new Set(
        confirmedRegistrations.map((item) => item._id.toString())
      );

      const seenRegistrations = new Set();
      const seenPlacements = new Set();
      const cleanedResults = [];

      for (const item of results) {
        const registrationId = String(item?.registrationId || '');
        const placement = Number(item?.placement);
        const kills = Number(item?.kills);

        if (
          !mongoose.Types.ObjectId.isValid(registrationId) ||
          !confirmedIds.has(registrationId)
        ) {
          throw new Error('INVALID_RESULT_REGISTRATION');
        }

        if (
          !Number.isInteger(placement) ||
          placement < 1 ||
          placement > confirmedRegistrations.length
        ) {
          throw new Error('INVALID_PLACEMENT');
        }

        if (
          !Number.isInteger(kills) ||
          kills < 0 ||
          kills > 99
        ) {
          throw new Error('INVALID_KILLS');
        }

        if (seenRegistrations.has(registrationId)) {
          throw new Error('DUPLICATE_REGISTRATION');
        }

        if (seenPlacements.has(placement)) {
          throw new Error('DUPLICATE_PLACEMENT');
        }

        seenRegistrations.add(registrationId);
        seenPlacements.add(placement);

        cleanedResults.push({
          registrationId,
          placement,
          kills,
          points: calculatePoints(placement, kills)
        });
      }

      if (seenRegistrations.size !== confirmedIds.size) {
        throw new Error('INCOMPLETE_RESULTS');
      }

      const byId = new Map(
        confirmedRegistrations.map((item) => [item._id.toString(), item])
      );

      const operations = cleanedResults.map((item) => {
        const previous = matchRows(byId.get(item.registrationId))
          .filter((row) => row.match !== match);
        const matches = [
          ...previous,
          { match, placement: item.placement, kills: item.kills, points: item.points }
        ].sort((a, b) => a.match - b.match);
        const latest = matches[matches.length - 1];

        return {
          updateOne: {
            filter: {
              _id: item.registrationId,
              scrim: scrim._id,
              status: 'CONFIRMED'
            },
            update: {
              $set: {
                matchResults: matches,
                placement: latest.placement,
                kills: matches.reduce((sum, row) => sum + row.kills, 0),
                points: matches.reduce((sum, row) => sum + row.points, 0),
                wins: matches.filter((row) => row.placement === 1).length,
                matchesPlayed: matches.length
              }
            }
          }
        };
      });

      await ScrimRegistration.bulkWrite(operations, { session });

      firstPublish = !(scrim.matchesSubmitted || []).includes(match);
      const submitted = new Set([...(scrim.matchesSubmitted || []), match]);
      // Older single-match scrims that were already completed count as done.
      if (scrim.status === 'COMPLETED' && matchCount === 1) submitted.add(1);
      scrim.matchesSubmitted = [...submitted].sort((a, b) => a - b);

      const final = scrim.matchesSubmitted.length >= matchCount;
      if (final) scrim.status = 'COMPLETED';
      await scrim.save({ session });

      summary = { matchNumber: match, matchCount, final, matchesSubmitted: scrim.matchesSubmitted };

      const rows = await scoredRegistrationsQuery(scrim._id)
        .session(session)
        .lean();

      leaderboard = sortAndFormatLeaderboard(rows);
    });

    // Tell the players (after the transaction has committed), only the
    // first time a match is published, not on every correction.
    if (firstPublish) events.fireAndForget(events.resultsPublished(scrimId, summary));

    // Arrays keep working for older callers; extra info rides along.
    leaderboard.summary = summary;
    return leaderboard;
  } finally {
    await session.endSession();
  }
}

// @desc Get the published leaderboard.
// @route GET /api/scrims/:id/leaderboard
// @access Public
const getLeaderboard = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scrim ID.'
      });
    }

    const scrim = await Scrim.findById(id)
      .select('_id status startsAt matchCount matchesSubmitted')
      .lean();

    if (!scrim) {
      return res.status(404).json({
        success: false,
        message: 'Scrim not found.'
      });
    }

    const matchCount = scrim.matchCount || 1;
    const matchesSubmitted = scrim.matchesSubmitted || [];
    const final = scrim.status === 'COMPLETED';

    // Multi-match scrims show live standings after the first match.
    if (!final && matchesSubmitted.length === 0) {
      return res.status(200).json({
        success: true,
        published: false,
        final: false,
        matchCount,
        matchesSubmitted,
        message: 'Results have not been published yet.',
        leaderboard: []
      });
    }

    const leaderboard = await buildLeaderboard(id);

    return res.status(200).json({
      success: true,
      published: true,
      final,
      matchCount,
      matchesSubmitted: final && matchesSubmitted.length === 0 ? [1] : matchesSubmitted,
      leaderboard
    });
  } catch (error) {
    console.error('Get Leaderboard Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error while fetching leaderboard.'
    });
  }
};

// @desc Host submits complete final results.
// @route PUT /api/scrims/:id/results
// @access Private - Scrim creator only
const saveResults = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid scrim ID.'
    });
  }

  const results = req.body?.results;

  if (
    !Array.isArray(results) ||
    results.length === 0 ||
    results.length > 100
  ) {
    return res.status(400).json({
      success: false,
      message: 'Provide results for all confirmed teams.'
    });
  }

  try {
    const leaderboard = await applyResults(id, req.user._id, results, req.body?.matchNumber || 1);
    const { summary } = leaderboard;

    return res.status(200).json({
      success: true,
      published: true,
      final: summary.final,
      matchCount: summary.matchCount,
      matchesSubmitted: summary.matchesSubmitted,
      message: summary.final
        ? 'Final results saved and published successfully.'
        : `Match ${summary.matchNumber} results saved. Live standings are updated.`,
      leaderboard: [...leaderboard]
    });
  } catch (error) {
    if (RESULT_ERRORS[error.message]) {
      const [statusCode, message] = RESULT_ERRORS[error.message];

      return res.status(statusCode).json({
        success: false,
        message
      });
    }

    console.error('Save Results Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error while saving results.'
    });
  }
};

module.exports = {
  buildLeaderboard,
  getLeaderboard,
  saveResults,
  applyResults,
  assertCanSubmitResults,
  RESULT_ERRORS,
  PLACEMENT_POINTS,
  calculatePoints
};
