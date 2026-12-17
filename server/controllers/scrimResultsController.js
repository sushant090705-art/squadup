
const mongoose = require('mongoose');

const Scrim = require('../models/Scrim');
const ScrimRegistration = require('../models/ScrimRegistration');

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

async function buildLeaderboard(scrimId) {
  const rows = await ScrimRegistration.find({
    scrim: scrimId,
    status: 'CONFIRMED',
    placement: { $ne: null },
    kills: { $ne: null },
    points: { $ne: null }
  })
    .populate('players', 'username')
    .populate('squad', 'squadName')
    .lean();

  rows.sort((a, b) =>
    b.points - a.points ||
    a.placement - b.placement ||
    b.kills - a.kills ||
    a.slotNumber - b.slotNumber
  );

  return rows.map((row, index) => ({
    rank: index + 1,
    registrationId: row._id,
    teamName:
      row.teamName ||
      row.squad?.squadName ||
      (row.players || [])
        .map((player) => player.username || 'Player')
        .join(' + '),
    slotNumber: row.slotNumber,
    placement: row.placement,
    kills: row.kills,
    points: row.points
  }));
}


// @desc Get final leaderboard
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
      .select('_id status')
      .lean();

    if (!scrim) {
      return res.status(404).json({
        success: false,
        message: 'Scrim not found.'
      });
    }

    const leaderboard = await buildLeaderboard(id);

    return res.status(200).json({
      success: true,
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


// @desc Host saves the final results of the single match
// @route PUT /api/scrims/:id/results
// @access Private - Scrim creator only
const saveResults = async (req, res) => {
  try {
    const { id } = req.params;
    const { results } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scrim ID.'
      });
    }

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

    const scrim = await Scrim.findById(id);

    if (!scrim) {
      return res.status(404).json({
        success: false,
        message: 'Scrim not found.'
      });
    }

    if (!scrim.createdBy.equals(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Only the scrim host can submit results.'
      });
    }

    if (
      ['CANCELLED', 'DRAFT', 'SCHEDULED'].includes(scrim.status)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Results cannot be submitted before the match starts.'
      });
    }

    const confirmedRegistrations =
      await ScrimRegistration.find({
        scrim: id,
        status: 'CONFIRMED'
      })
        .select('_id')
        .lean();

    if (
      confirmedRegistrations.length === 0 ||
      results.length !== confirmedRegistrations.length
    ) {
      return res.status(400).json({
        success: false,
        message:
          `Submit results for all ${confirmedRegistrations.length} confirmed teams.`
      });
    }

    const confirmedIds = new Set(
      confirmedRegistrations.map((item) =>
        item._id.toString()
      )
    );

    const seenRegistrations = new Set();
    const seenPlacements = new Set();
    const cleanedResults = [];

    for (const item of results) {
      const registrationId = String(
        item?.registrationId || ''
      );

      const placement = Number(item?.placement);
      const kills = Number(item?.kills);

      if (
        !mongoose.Types.ObjectId.isValid(registrationId) ||
        !confirmedIds.has(registrationId)
      ) {
        return res.status(400).json({
          success: false,
          message:
            'Every result must belong to a confirmed registration.'
        });
      }

      if (
        !Number.isInteger(placement) ||
        placement < 1 ||
        placement > confirmedRegistrations.length
      ) {
        return res.status(400).json({
          success: false,
          message:
            `Placement must be between 1 and ${confirmedRegistrations.length}.`
        });
      }

      if (
        !Number.isInteger(kills) ||
        kills < 0 ||
        kills > 99
      ) {
        return res.status(400).json({
          success: false,
          message: 'Kills must be a whole number between 0 and 99.'
        });
      }

      if (seenRegistrations.has(registrationId)) {
        return res.status(400).json({
          success: false,
          message: 'A team cannot appear twice in results.'
        });
      }

      if (seenPlacements.has(placement)) {
        return res.status(400).json({
          success: false,
          message: 'Each team must have a unique placement.'
        });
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

    if (
      seenRegistrations.size !== confirmedIds.size
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Results are incomplete. Submit results for every confirmed team.'
      });
    }

    await ScrimRegistration.bulkWrite(
      cleanedResults.map((item) => ({
        updateOne: {
          filter: {
            _id: item.registrationId,
            scrim: id,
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
      }))
    );

    const leaderboard = await buildLeaderboard(id);

    return res.status(200).json({
      success: true,
      message: 'Final match results saved successfully.',
      leaderboard
    });

  } catch (error) {
    console.error('Save Results Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error while saving results.'
    });
  }
};

module.exports = {
  getLeaderboard,
  saveResults
};
