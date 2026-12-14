
const mongoose = require('mongoose');

// Each game has its own gaming identity.
const gameProfileSchema = new mongoose.Schema(
  {
    game: {
      type: String,
      required: true,
      enum: ['BGMI', 'FREE_FIRE', 'COD_MOBILE']
    },

    inGameName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30
    },

    playerId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50
    },

    role: {
      type: String,
      enum: [
        'Assaulter',
        'Support',
        'Sniper',
        'IGL',
        'Rusher',
        'Fragger',
        'Flex',
        'Other'
      ],
      default: 'Other'
    },

    preferredMode: {
      type: String,
      enum: ['Solo', 'Duo', 'Squad'],
      default: 'Squad'
    },

    experienceYears: {
      type: Number,
      min: 0,
      max: 30,
      default: 0
    }
  },
  { _id: true }
);

// Main player profile.
const playerProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true
    },

    displayName: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 30
    },

    bio: {
      type: String,
      trim: true,
      maxlength: 300,
      default: ''
    },

    region: {
      type: String,
      trim: true,
      maxlength: 60,
      default: ''
    },

    languages: {
      type: [String],
      default: []
    },

    games: {
      type: [gameProfileSchema],
      default: []
    }
  },
  { timestamps: true }
);

// Prevent duplicate profiles for the same game.
playerProfileSchema.pre('validate', function () {
  const gameNames = this.games.map((item) => item.game);

  if (new Set(gameNames).size !== gameNames.length) {
    this.invalidate('games', 'A game profile already exists for this game.');
  }
});

module.exports = mongoose.model('PlayerProfile', playerProfileSchema);
