const mongoose = require('mongoose');

const ScrimRegistration = require('../models/ScrimRegistration');
const User = require('../models/User');

const GAMES = ['BGMI', 'FREE_FIRE', 'COD_MOBILE'];

// Start of the current calendar month (server time) for "this season".
function seasonStart() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

// Results only count once a scrim is COMPLETED. Older single-match
// registrations have no matchResults, so their totals count as one match.
function scoredStages({ since, game, extraMatch = {} }) {
  const scrimMatch = { 'scrimDoc.status': 'COMPLETED' };
  if (since) scrimMatch['scrimDoc.startsAt'] = { $gte: since };
  if (game) scrimMatch['scrimDoc.game'] = game;

  return [
    { $match: { status: 'CONFIRMED', points: { $ne: null }, ...extraMatch } },
    {
      $lookup: {
        from: 'scrims',
        localField: 'scrim',
        foreignField: '_id',
        as: 'scrimDoc',
        pipeline: [{ $project: { title: 1, scrimNumber: 1, game: 1, mode: 1, startsAt: 1, status: 1, matchCount: 1 } }]
      }
    },
    { $unwind: '$scrimDoc' },
    { $match: scrimMatch },
    {
      $addFields: {
        winsCalc: {
          $cond: [
            { $gt: [{ $size: { $ifNull: ['$matchResults', []] } }, 0] },
            {
              $size: {
                $filter: { input: '$matchResults', as: 'm', cond: { $eq: ['$$m.placement', 1] } }
              }
            },
            { $cond: [{ $eq: ['$placement', 1] }, 1, 0] }
          ]
        },
        matchesCalc: { $max: [{ $size: { $ifNull: ['$matchResults', []] } }, 1] }
      }
    }
  ];
}

const totalsGroup = {
  scrims: { $sum: 1 },
  matches: { $sum: '$matchesCalc' },
  points: { $sum: '$points' },
  kills: { $sum: '$kills' },
  wins: { $sum: '$winsCalc' }
};

function readFilters(query) {
  const period = query.period === 'all' ? 'all' : 'month';
  const game = GAMES.includes(query.game) ? query.game : null;
  return { period, game, since: period === 'month' ? seasonStart() : null };
}

// @route GET /api/stats/leaderboard?period=month|all&game=BGMI&type=players|squads
// @access Public
exports.getSeasonLeaderboard = async (req, res, next) => {
  try {
    const { period, game, since } = readFilters(req.query);
    const type = req.query.type === 'squads' ? 'squads' : 'players';

    let rows;

    if (type === 'players') {
      rows = await ScrimRegistration.aggregate([
        ...scoredStages({ since, game }),
        { $unwind: '$players' },
        { $group: { _id: '$players', ...totalsGroup } },
        { $sort: { points: -1, wins: -1, kills: -1 } },
        { $limit: 50 },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'user',
            pipeline: [{ $project: { username: 1, avatar: 1 } }]
          }
        },
        { $unwind: '$user' }
      ]);

      rows = rows.map((row, index) => ({
        rank: index + 1,
        id: row._id,
        name: row.user.username,
        imageUrl: row.user.avatar?.url || null,
        scrims: row.scrims,
        matches: row.matches,
        points: row.points,
        kills: row.kills,
        wins: row.wins
      }));
    } else {
      rows = await ScrimRegistration.aggregate([
        ...scoredStages({ since, game, extraMatch: { squad: { $ne: null } } }),
        { $group: { _id: '$squad', ...totalsGroup } },
        { $sort: { points: -1, wins: -1, kills: -1 } },
        { $limit: 50 },
        {
          $lookup: {
            from: 'squads',
            localField: '_id',
            foreignField: '_id',
            as: 'squadDoc',
            pipeline: [{ $project: { squadName: 1, logo: 1, game: 1 } }]
          }
        },
        { $unwind: '$squadDoc' }
      ]);

      rows = rows.map((row, index) => ({
        rank: index + 1,
        id: row._id,
        name: row.squadDoc.squadName,
        imageUrl: row.squadDoc.logo?.url || null,
        game: row.squadDoc.game,
        scrims: row.scrims,
        matches: row.matches,
        points: row.points,
        kills: row.kills,
        wins: row.wins
      }));
    }

    return res.status(200).json({
      success: true,
      period,
      game,
      type,
      since,
      leaderboard: rows
    });
  } catch (error) {
    return next(error);
  }
};

function summarise(row) {
  const matches = row?.matches || 0;
  return {
    scrims: row?.scrims || 0,
    matches,
    points: row?.points || 0,
    kills: row?.kills || 0,
    wins: row?.wins || 0,
    avgPoints: matches ? Math.round(((row.points || 0) / matches) * 10) / 10 : 0,
    avgKills: matches ? Math.round(((row.kills || 0) / matches) * 10) / 10 : 0
  };
}

// @route GET /api/stats/players/:id
// @access Public
exports.getPlayerStats = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid player ID.' });
    }

    const user = await User.findById(id).select('username avatar').lean();
    if (!user) return res.status(404).json({ success: false, message: 'Player not found.' });

    const playerId = new mongoose.Types.ObjectId(id);
    const mine = { players: playerId };

    const [overall, season, byGame, recent] = await Promise.all([
      ScrimRegistration.aggregate([
        ...scoredStages({ extraMatch: mine }),
        { $group: { _id: null, ...totalsGroup } }
      ]),
      ScrimRegistration.aggregate([
        ...scoredStages({ since: seasonStart(), extraMatch: mine }),
        { $group: { _id: null, ...totalsGroup } }
      ]),
      ScrimRegistration.aggregate([
        ...scoredStages({ extraMatch: mine }),
        { $group: { _id: '$scrimDoc.game', ...totalsGroup } },
        { $sort: { points: -1 } }
      ]),
      ScrimRegistration.aggregate([
        ...scoredStages({ extraMatch: mine }),
        { $sort: { 'scrimDoc.startsAt': -1 } },
        { $limit: 10 },
        {
          $project: {
            scrim: '$scrimDoc',
            teamName: 1,
            points: 1,
            kills: 1,
            placement: 1,
            winsCalc: 1,
            matchesCalc: 1
          }
        }
      ])
    ]);

    return res.status(200).json({
      success: true,
      player: { _id: user._id, username: user.username, avatarUrl: user.avatar?.url || null },
      overall: summarise(overall[0]),
      season: summarise(season[0]),
      byGame: byGame.map((row) => ({ game: row._id, ...summarise(row) })),
      recent: recent.map((row) => ({
        scrimId: row.scrim._id,
        title: row.scrim.title,
        scrimNumber: row.scrim.scrimNumber,
        game: row.scrim.game,
        mode: row.scrim.mode,
        startsAt: row.scrim.startsAt,
        teamName: row.teamName || null,
        points: row.points,
        kills: row.kills,
        wins: row.winsCalc,
        matches: row.matchesCalc,
        lastPlacement: row.placement
      }))
    });
  } catch (error) {
    return next(error);
  }
};
