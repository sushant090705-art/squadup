const mongoose = require('mongoose');

// Casual BGMI lobbies: a player invites others to TDM or WOW games.
const PLAY_MODES = ['TDM', 'WOW'];

// TDM (Arena) formats and the total players each one holds.
const TDM_TEAM_SIZES = { '1v1': 2, '2v2': 4, '4v4': 8, '8v8': 16 };
const TDM_MAPS = ['Any', 'Warehouse', 'Ruins', 'Hangar', 'Santorini'];

// WOW maps vary a lot; the host picks how many players they want.
const WOW_MAX_PLAYERS_NEEDED = 7;
const PLAY_DESCRIPTION_MAX_LENGTH = 500;

// How long a lobby stays listed after its start time.
const LOBBY_LIFETIME_MS = 3 * 60 * 60 * 1000;

// After a lobby ends, members still see it (to add results) for a day.
const LOBBY_RECENT_MS = 24 * 60 * 60 * 1000;

// Ended lobbies, their screenshots and chat are deleted after a week.
const LOBBY_CLEANUP_MS = 7 * 24 * 60 * 60 * 1000;

const MAX_LOBBY_RESULTS = 6;

// Match result screenshot, stored on Cloudinary.
const resultSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now }
  },
  { _id: true }
);

const playLobbySchema = new mongoose.Schema(
  {
    host: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },

    mode: {
      type: String,
      enum: PLAY_MODES,
      required: true
    },

    // TDM only.
    teamSize: {
      type: String,
      enum: [...Object.keys(TDM_TEAM_SIZES), null],
      default: null
    },

    // TDM arena map, or the WOW map's name.
    map: {
      type: String,
      trim: true,
      maxlength: 60,
      default: ''
    },

    // WOW map code shown in the game's WOW tab (e.g. 000-010-047).
    mapCode: {
      type: String,
      trim: true,
      maxlength: 20,
      default: ''
    },

    // Whatever the host wants to say: rules, skill level, mic, etc.
    description: {
      type: String,
      trim: true,
      maxlength: PLAY_DESCRIPTION_MAX_LENGTH,
      default: ''
    },

    // Players wanted besides the host.
    playersNeeded: {
      type: Number,
      required: true,
      min: 1,
      max: 15
    },

    players: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }],

    startsAt: {
      type: Date,
      required: true
    },

    // Open lists hide a lobby after this.
    expiresAt: {
      type: Date,
      required: true
    },

    // Set when the host closes the lobby.
    endedAt: {
      type: Date,
      default: null
    },

    results: {
      type: [resultSchema],
      default: []
    },

    status: {
      type: String,
      enum: ['OPEN', 'CLOSED'],
      default: 'OPEN',
      index: true
    }
  },
  { timestamps: true }
);

playLobbySchema.index({ status: 1, expiresAt: 1, startsAt: 1 });
playLobbySchema.index({ players: 1, expiresAt: 1 });
playLobbySchema.index({ host: 1, expiresAt: 1 });
playLobbySchema.index({ endedAt: 1 });

module.exports = mongoose.model('PlayLobby', playLobbySchema);
module.exports.PLAY_MODES = PLAY_MODES;
module.exports.TDM_TEAM_SIZES = TDM_TEAM_SIZES;
module.exports.TDM_MAPS = TDM_MAPS;
module.exports.WOW_MAX_PLAYERS_NEEDED = WOW_MAX_PLAYERS_NEEDED;
module.exports.PLAY_DESCRIPTION_MAX_LENGTH = PLAY_DESCRIPTION_MAX_LENGTH;
module.exports.LOBBY_LIFETIME_MS = LOBBY_LIFETIME_MS;
module.exports.LOBBY_RECENT_MS = LOBBY_RECENT_MS;
module.exports.LOBBY_CLEANUP_MS = LOBBY_CLEANUP_MS;
module.exports.MAX_LOBBY_RESULTS = MAX_LOBBY_RESULTS;
