const mongoose = require('mongoose');

const Scrim = require('../models/Scrim');
const ScrimRegistration = require('../models/ScrimRegistration');

const {
  computeScrimStatus
} = require('../utils/scrimStatus');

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

function sortAndFormatLeaderboard(rows) {
  rows.sort((a, b) =>
    b.points - a.points ||
    a.placement - b.placement ||
    b.kills - a.kills ||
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
  NO_CONFIRMED_TEAMS: [400, 'There are no confirmed teams in this scrim.'],
  INCOMPLETE_RESULTS: [400, 'Submit a unique placement and kills for every confirmed team.'],
  INVALID_RESULT_REGISTRATION: [400, 'Every result must belong to a confirmed registration.'],
  INVALID_PLACEMENT: [400, 'Placement must be a unique whole number within the number of confirmed teams.'],
  INVALID_KILLS: [400, 'Kills must be a whole number between 0 and 99.'],
  DUPLICATE_REGISTRATION: [400, 'A team cannot appear twice in results.'],
  DUPLICATE_PLACEMENT: [400, 'Each team must have a unique placement.']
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
}

// Validate and save final results for every confirmed team, mark the
// scrim COMPLETED and return the new leaderboard. Used by the manual
// results form and by screenshot auto-publish.
async function applyResults(scrimId, userId, results) {
  const session = await mongoose.startSession();

  try {
    let leaderboard = [];

    await session.withTransaction(async () => {
      const scrim = await Scrim.findById(scrimId).session(session);

      assertCanSubmitResults(scrim, userId);

      const confirmedRegistrations = await ScrimRegistration.find({
        scrim: scrim._id,
        status: 'CONFIRMED'
      })
        .select('_id')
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

      const operations = cleanedResults.map((item) => ({
        updateOne: {
          filter: {
            _id: item.registrationId,
            scrim: scrim._id,
            status: 'CONFIRMED'
          },
          update: {
            $set: {
              placement: item.placement,
              kills: item.kills,
              points: item.points
            }
          }
        }
      }));

      await ScrimRegistration.bulkWrite(operations, { session });

      scrim.status = 'COMPLETED';
      await scrim.save({ session });

      const rows = await scoredRegistrationsQuery(scrim._id)
        .session(session)
        .lean();

      leaderboard = sortAndFormatLeaderboard(rows);
    });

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
      .select('_id status startsAt')
      .lean();

    if (!scrim) {
      return res.status(404).json({
        success: false,
        message: 'Scrim not found.'
      });
    }

    if (scrim.status !== 'COMPLETED') {
      return res.status(200).json({
        success: true,
        published: false,
        message: 'Final results have not been published yet.',
        leaderboard: []
      });
    }

    const leaderboard = await buildLeaderboard(id);

    return res.status(200).json({
      success: true,
      published: true,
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
    const leaderboard = await applyResults(id, req.user._id, results);

    return res.status(200).json({
      success: true,
      published: true,
      message: 'Final results saved and published successfully.',
      leaderboard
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
  getLeaderboard,
  saveResults,
  applyResults,
  assertCanSubmitResults,
  RESULT_ERRORS,
  PLACEMENT_POINTS,
  calculatePoints
};
