const mongoose = require('mongoose');

const PlayLobby = require('../models/PlayLobby');
const PlayerProfile = require('../models/PlayerProfile');
const User = require('../models/User');
const { notify } = require('../utils/notify');

const {
  PLAY_MODES,
  TDM_TEAM_SIZES,
  TDM_MAPS,
  WOW_MAX_PLAYERS_NEEDED,
  PLAY_DESCRIPTION_MAX_LENGTH,
  LOBBY_LIFETIME_MS
} = PlayLobby;

const MAX_OPEN_LOBBIES_PER_HOST = 3;
const MAX_SCHEDULE_AHEAD_MS = 7 * 24 * 60 * 60 * 1000;
const PLAY_TAB = 'TDM & WOW';

const isId = (value) => mongoose.Types.ObjectId.isValid(String(value || ''));
const sameId = (a, b) => String(a?._id || a) === String(b?._id || b);

function modeLabel(lobby) {
  return lobby.mode === 'TDM'
    ? `TDM ${lobby.teamSize || ''}`.trim()
    : `WOW${lobby.map ? ` · ${lobby.map}` : ''}`;
}

function serializeUser(user) {
  return {
    _id: user?._id || user,
    username: user?.username || 'Player',
    avatarUrl: user?.avatar?.url || null
  };
}

// In-game IDs are shown only to the host and players of the lobby,
// so they can add each other in BGMI.
async function bgmiIdsFor(userIds) {
  const profiles = await PlayerProfile.find({ user: { $in: userIds } })
    .select('user games')
    .lean();

  return new Map(profiles.map((profile) => {
    const bgmi = (profile.games || []).find((game) => game.game === 'BGMI');
    return [String(profile.user), bgmi ? { inGameName: bgmi.inGameName, playerId: bgmi.playerId } : null];
  }));
}

async function serializeLobbies(lobbies, viewerId) {
  const memberIds = new Set();
  lobbies.forEach((lobby) => {
    const isMember = sameId(lobby.host, viewerId) || lobby.players.some((player) => sameId(player, viewerId));
    if (isMember) {
      memberIds.add(String(lobby.host?._id || lobby.host));
      lobby.players.forEach((player) => memberIds.add(String(player?._id || player)));
    }
  });

  const gameIds = memberIds.size ? await bgmiIdsFor([...memberIds]) : new Map();

  return lobbies.map((lobby) => {
    const isHost = sameId(lobby.host, viewerId);
    const joined = lobby.players.some((player) => sameId(player, viewerId));
    const isMember = isHost || joined;
    const withGameId = (user) => ({
      ...serializeUser(user),
      ...(isMember ? { bgmi: gameIds.get(String(user?._id || user)) || null } : {})
    });

    return {
      _id: lobby._id,
      mode: lobby.mode,
      teamSize: lobby.teamSize,
      map: lobby.map,
      mapCode: lobby.mapCode,
      description: lobby.description,
      playersNeeded: lobby.playersNeeded,
      playersJoined: lobby.players.length,
      full: lobby.players.length >= lobby.playersNeeded,
      startsAt: lobby.startsAt,
      expiresAt: lobby.expiresAt,
      status: lobby.status,
      createdAt: lobby.createdAt,
      host: withGameId(lobby.host),
      // Everyone sees who joined; only members see in-game IDs.
      players: lobby.players.map(withGameId),
      isHost,
      joined
    };
  });
}

const POPULATE_USERS = [
  { path: 'host', select: 'username avatar' },
  { path: 'players', select: 'username avatar' }
];

function activeFilter() {
  return { status: 'OPEN', expiresAt: { $gt: new Date() } };
}

// @route GET /api/play?mode=TDM|WOW
// Open lobbies from other players, soonest first.
exports.listLobbies = async (req, res, next) => {
  try {
    const filter = activeFilter();
    const mode = String(req.query.mode || '').toUpperCase();
    if (PLAY_MODES.includes(mode)) filter.mode = mode;

    // Lobbies the user hosts or joined are listed under /mine instead.
    filter.host = { $ne: req.user._id };
    filter.players = { $ne: req.user._id };
    if (req.user.blockedUsers?.length) {
      filter.host.$nin = req.user.blockedUsers;
    }

    const lobbies = await PlayLobby.find(filter)
      .sort({ startsAt: 1 })
      .limit(60)
      .populate(POPULATE_USERS)
      .lean();

    return res.status(200).json({
      success: true,
      lobbies: await serializeLobbies(lobbies, req.user._id)
    });
  } catch (error) {
    return next(error);
  }
};

// @route GET /api/play/mine
// Lobbies the user hosts or joined that are still running.
exports.myLobbies = async (req, res, next) => {
  try {
    const lobbies = await PlayLobby.find({
      ...activeFilter(),
      $or: [{ host: req.user._id }, { players: req.user._id }]
    })
      .sort({ startsAt: 1 })
      .populate(POPULATE_USERS)
      .lean();

    return res.status(200).json({
      success: true,
      lobbies: await serializeLobbies(lobbies, req.user._id)
    });
  } catch (error) {
    return next(error);
  }
};

// @route POST /api/play
// body: { mode, teamSize?, map?, mapCode?, description?, playersNeeded, startsAt? }
exports.createLobby = async (req, res, next) => {
  try {
    const body = req.body || {};
    const mode = String(body.mode || '').toUpperCase();

    if (!PLAY_MODES.includes(mode)) {
      return res.status(400).json({ success: false, message: 'Choose TDM or WOW mode.' });
    }

    const description = String(body.description || '').trim();
    if (description.length > PLAY_DESCRIPTION_MAX_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Description is too long (max ${PLAY_DESCRIPTION_MAX_LENGTH} characters).`
      });
    }

    const lobby = { host: req.user._id, mode, description };
    let maxPlayersNeeded = WOW_MAX_PLAYERS_NEEDED;

    if (mode === 'TDM') {
      const teamSize = String(body.teamSize || '');
      if (!TDM_TEAM_SIZES[teamSize]) {
        return res.status(400).json({ success: false, message: 'Choose a TDM format: 1v1, 2v2, 4v4 or 8v8.' });
      }
      const map = String(body.map || 'Any');
      if (!TDM_MAPS.includes(map)) {
        return res.status(400).json({ success: false, message: 'Choose a TDM map.' });
      }
      lobby.teamSize = teamSize;
      lobby.map = map;
      maxPlayersNeeded = TDM_TEAM_SIZES[teamSize] - 1;
    } else {
      const map = String(body.map || '').trim();
      const mapCode = String(body.mapCode || '').trim();
      if (map.length > 60) {
        return res.status(400).json({ success: false, message: 'WOW map name is too long (max 60 characters).' });
      }
      if (mapCode && !/^[A-Za-z0-9-]{1,20}$/.test(mapCode)) {
        return res.status(400).json({ success: false, message: 'Map code can only have letters, numbers and dashes.' });
      }
      lobby.map = map;
      lobby.mapCode = mapCode;
    }

    const playersNeeded = Number(body.playersNeeded);
    if (!Number.isInteger(playersNeeded) || playersNeeded < 1 || playersNeeded > maxPlayersNeeded) {
      return res.status(400).json({
        success: false,
        message: `Players needed must be between 1 and ${maxPlayersNeeded}.`
      });
    }
    lobby.playersNeeded = playersNeeded;

    const now = Date.now();
    let startsAt = new Date(now);
    if (body.startsAt) {
      startsAt = new Date(body.startsAt);
      if (Number.isNaN(startsAt.getTime())) {
        return res.status(400).json({ success: false, message: 'Start time is not valid.' });
      }
      // A time a few minutes in the past just means "now".
      if (startsAt.getTime() < now - 10 * 60 * 1000) {
        return res.status(400).json({ success: false, message: 'Start time cannot be in the past.' });
      }
      if (startsAt.getTime() > now + MAX_SCHEDULE_AHEAD_MS) {
        return res.status(400).json({ success: false, message: 'You can schedule up to 7 days ahead.' });
      }
      if (startsAt.getTime() < now) startsAt = new Date(now);
    }
    lobby.startsAt = startsAt;
    lobby.expiresAt = new Date(startsAt.getTime() + LOBBY_LIFETIME_MS);

    const openCount = await PlayLobby.countDocuments({ ...activeFilter(), host: req.user._id });
    if (openCount >= MAX_OPEN_LOBBIES_PER_HOST) {
      return res.status(400).json({
        success: false,
        message: `You can have up to ${MAX_OPEN_LOBBIES_PER_HOST} open lobbies. Close one first.`
      });
    }

    const created = await PlayLobby.create(lobby);
    const populated = await PlayLobby.findById(created._id).populate(POPULATE_USERS).lean();
    const [serialized] = await serializeLobbies([populated], req.user._id);

    return res.status(201).json({ success: true, message: 'Lobby posted.', lobby: serialized });
  } catch (error) {
    return next(error);
  }
};

async function loadActiveLobby(id) {
  if (!isId(id)) return null;
  return PlayLobby.findOne({ _id: id, ...activeFilter() });
}

async function respondWithLobby(res, lobbyId, viewerId, message) {
  const populated = await PlayLobby.findById(lobbyId).populate(POPULATE_USERS).lean();
  const [serialized] = populated ? await serializeLobbies([populated], viewerId) : [null];
  return res.status(200).json({ success: true, message, lobby: serialized });
}

// @route POST /api/play/:id/join
exports.joinLobby = async (req, res, next) => {
  try {
    const lobby = await loadActiveLobby(req.params.id);
    if (!lobby) {
      return res.status(404).json({ success: false, message: 'This lobby is closed or no longer exists.' });
    }
    if (sameId(lobby.host, req.user._id)) {
      return res.status(400).json({ success: false, message: 'This is your own lobby.' });
    }
    if (lobby.players.some((player) => sameId(player, req.user._id))) {
      return respondWithLobby(res, lobby._id, req.user._id, 'You already joined this lobby.');
    }

    const host = await User.findById(lobby.host).select('blockedUsers').lean();
    const blocked = (host?.blockedUsers || []).some((id) => sameId(id, req.user._id))
      || (req.user.blockedUsers || []).some((id) => sameId(id, lobby.host));
    if (blocked) {
      return res.status(403).json({ success: false, message: 'You cannot join this lobby.' });
    }

    // Atomic: only adds the player while a spot is still free.
    const updated = await PlayLobby.findOneAndUpdate(
      {
        _id: lobby._id,
        ...activeFilter(),
        players: { $ne: req.user._id },
        $expr: { $lt: [{ $size: '$players' }, '$playersNeeded'] }
      },
      { $addToSet: { players: req.user._id } },
      { new: true }
    );

    if (!updated) {
      return res.status(409).json({ success: false, message: 'This lobby is already full.' });
    }

    const spotsLeft = updated.playersNeeded - updated.players.length;
    notify([lobby.host], {
      type: 'PLAY_JOINED',
      title: `${req.user.username} joined your ${modeLabel(updated)} lobby`,
      body: spotsLeft > 0
        ? `${spotsLeft} spot${spotsLeft === 1 ? '' : 's'} left.`
        : 'Your lobby is full. Time to play!',
      link: { tab: PLAY_TAB }
    });

    return respondWithLobby(res, updated._id, req.user._id, 'You joined the lobby.');
  } catch (error) {
    return next(error);
  }
};

// @route POST /api/play/:id/leave
exports.leaveLobby = async (req, res, next) => {
  try {
    const lobby = await loadActiveLobby(req.params.id);
    if (!lobby || !lobby.players.some((player) => sameId(player, req.user._id))) {
      return res.status(404).json({ success: false, message: 'You are not in this lobby.' });
    }

    await PlayLobby.updateOne({ _id: lobby._id }, { $pull: { players: req.user._id } });

    notify([lobby.host], {
      type: 'PLAY_LEFT',
      title: `${req.user.username} left your ${modeLabel(lobby)} lobby`,
      body: 'A spot opened up again.',
      link: { tab: PLAY_TAB }
    });

    return res.status(200).json({ success: true, message: 'You left the lobby.' });
  } catch (error) {
    return next(error);
  }
};

// @route POST /api/play/:id/close  (host only)
exports.closeLobby = async (req, res, next) => {
  try {
    const lobby = await loadActiveLobby(req.params.id);
    if (!lobby) {
      return res.status(404).json({ success: false, message: 'This lobby is already closed.' });
    }
    if (!sameId(lobby.host, req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the host can close this lobby.' });
    }

    lobby.status = 'CLOSED';
    await lobby.save();

    notify(lobby.players, {
      type: 'PLAY_CLOSED',
      title: `${req.user.username} closed the ${modeLabel(lobby)} lobby`,
      body: 'Find another lobby in TDM & WOW.',
      link: { tab: PLAY_TAB }
    });

    return res.status(200).json({ success: true, message: 'Lobby closed.' });
  } catch (error) {
    return next(error);
  }
};
