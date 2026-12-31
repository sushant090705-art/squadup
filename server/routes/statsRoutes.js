const express = require('express');

const { getSeasonLeaderboard, getPlayerStats } = require('../controllers/statsController');

const router = express.Router();

// Public: rankings and player stats are visible to everyone.
router.get('/leaderboard', getSeasonLeaderboard);
router.get('/players/:id', getPlayerStats);

module.exports = router;
