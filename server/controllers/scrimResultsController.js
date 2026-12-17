const mongoose = require('mongoose');

const Scrim = require('../models/Scrim');
const ScrimRegistration = require('../models/ScrimRegistration');
const { computeScrimStatus } = require('../utils/scrimStatus');

// Points for finishing position (BGMI style). Everything below 8th = 0.
const PLACEMENT_POINTS = { 1: 15, 2: 12, 3: 10, 4: 8, 5: 6, 6: 4, 7: 2, 8: 1 };
const POINTS_PER_KILL = 1;

function calculatePoints(placement, kills) {
  return (PLACEMENT_POINTS[placement] || 0) + kills * POINTS_PER_KILL;
}

async function buildLeaderboard(scrimId) {
  const rows = await ScrimRegistration.find({
    scrim: scrimId,
    status: 'CONFIRMED',
    points: { $ne: null }
  })
    .populate('players', 'username')
    .populate('squad', 'squadName')
    .lean();

  rows.sort(
    (a, b) =>
      b.points - a.points ||
      b.kills - a.kills ||
      a.placement - b.placement
  );

  return rows.map((row, index) => ({
    rank: index + 1,
    registrationId: row._id,
    teamName:
      row.squad?.squadName ||
      row.players.map((player) => player.username).join(' + '),
    slotNumber: row.slotNumber,
    placement: row.placement,
    kills: row.kills,
    points: row.points
  }));
}

// @desc    Public leaderboard of a scrim
// @route   GET /api/scrims/:id/leaderboard
// @access  Public
const getLeaderboard = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid scrim ID.' });
    }

    const scrim = await Scrim.findById(id).select('_id').lean();

    if (!scrim) {
      return res.status(404).json({ success: false, message: 'Scrim not found.' });
    }

    return res.status(200).json({
      success: true,
      leaderboard: await buildLeaderboard(id)
    });
  } catch (error) {
    console.error('Get Leaderboard Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error while fetching the leaderboard.'
    });
  }
};

// @desc    Save placements and kills for confirmed teams
// @route   PUT /api/scrims/:id/results
// @access  Private - Creator only
const saveResults = async (req, res) => {
  try {
    const { id } = req.params;
    const { results } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid scrim ID.' });
    }

    if (!Array.isArray(results) || results.length === 0 || results.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Provide a results list with 1 to 100 teams.'
      });
    }

    const scrim = await Scrim.findById(id);

    if (!scrim) {
      return res.status(404).json({ success: false, message: 'Scrim not found.' });
    }

    if (scrim.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the scrim creator can enter results.'
      });
    }

    const status = computeScrimStatus(scrim);

    if (!['IN_PROGRESS', 'COMPLETED'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Results can be entered once the scrim has started.'
      });
    }

    const seenRegistrations = new Set();
    const seenPlacements = new Set();
    const cleaned = [];

    for (const item of results) {
      const placement = Number(item?.placement);
      const kills = Number(item?.kills);

      if (!mongoose.Types.ObjectId.isValid(item?.registrationId)) {
        return res.status(400).json({ success: false, message: 'Invalid registration in results.' });
      }

      if (!Number.isInteger(placement) || placement < 1 || placement > scrim.maxSlots) {
        return res.status(400).json({
          success: false,
          message: `Placement must be a whole number between 1 and ${scrim.maxSlots}.`
        });
      }

      if (!Number.isInteger(kills) || kills < 0 || kills > 99) {
        return res.status(400).json({
          success: false,
          message: 'Kills must be a whole number between 0 and 99.'
        });
      }

      const registrationId = String(item.registrationId);

      if (seenRegistrations.has(registrationId)) {
        return res.status(400).json({ success: false, message: 'A team appears twice in the results.' });
      }

      if (seenPlacements.has(placement)) {
        return res.status(400).json({
          success: false,
          message: 'Each team needs a different placement.'
        });
      }

      seenRegistrations.add(registrationId);
      seenPlacements.add(placement);
      cleaned.push({ registrationId, placement, kills });
    }

    const confirmed = await ScrimRegistration.find({
      _id: { $in: cleaned.map((item) => item.registrationId) },
      scrim: id,
      status: 'CONFIRMED'
    })
      .select('_id')
      .lean();

    if (confirmed.length !== cleaned.length) {
      return res.status(400).json({
        success: false,
        message: 'Results can only be entered for confirmed teams of this scrim.'
      });
    }

    await ScrimRegistration.bulkWrite(
      cleaned.map((item) => ({
        updateOne: {
          filter: { _id: item.registrationId, scrim: id, status: 'CONFIRMED' },
          update: {
            $set: {
              placement: item.placement,
              kills: item.kills,
              points: calculatePoints(item.placement, item.kills)
            }
          }
        }
      }))
    );

    return res.status(200).json({
      success: true,
      message: 'Results saved.',
      leaderboard: await buildLeaderboard(id)
    });
  } catch (error) {
    console.error('Save Results Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error while saving results.'
    });
  }
};

module.exports = { getLeaderboard, saveResults };