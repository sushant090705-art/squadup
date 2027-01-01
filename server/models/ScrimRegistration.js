
const mongoose = require('mongoose');

const scrimRegistrationSchema = new mongoose.Schema(
  {
    scrim: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Scrim',
      required: true,
      index: true
    },

    registeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },

    // User who leads the registration and receives room credentials
    teamLeader: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },

    entryType: {
      type: String,
      required: true,
      enum: ['SOLO', 'DUO', 'SQUAD']
    },

    // Existing Squad reference for SQUAD registrations
    squad: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Squad',
      default: null
    },

    // Registered players
    players: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
      }
    ],

    teamName: {
      type: String,
      trim: true,
      maxlength: 50,
      default: ''
    },

    status: {
      type: String,
      enum: [
        'PENDING',
        'CONFIRMED',
        'WAITLISTED',
        'CANCELLED',
        'REJECTED'
      ],
      default: 'PENDING',
      index: true
    },

    slotNumber: {
      type: Number,
      min: 1,
      default: null
    },

    checkedInAt: {
      type: Date,
      default: null
    },

    cancelledAt: {
      type: Date,
      default: null
    },

    // Single-match results
    placement: {
      type: Number,
      min: 1,
      default: null
    },

    kills: {
      type: Number,
      min: 0,
      default: 0
    },

    points: {
      type: Number,
      min: 0,
      default: 0
    },

    // Per-match results; placement/kills/points above hold the totals
    // (placement = finish in the latest match) for the leaderboard.
    matchResults: {
      type: [{
        _id: false,
        match: { type: Number, min: 1, max: 6, required: true },
        placement: { type: Number, min: 1, required: true },
        kills: { type: Number, min: 0, required: true },
        points: { type: Number, min: 0, required: true }
      }],
      default: []
    },

    wins: {
      type: Number,
      min: 0,
      default: 0
    },

    matchesPlayed: {
      type: Number,
      min: 0,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

// Validate registration data
scrimRegistrationSchema.pre('validate', function () {
  const expectedPlayerCounts = {
    SOLO: 1,
    DUO: 2,
    SQUAD: 4
  };

  const expectedCount = expectedPlayerCounts[this.entryType];

  if (!expectedCount) {
    this.invalidate('entryType', 'Invalid registration type.');
    return;
  }

  if (!this.players || this.players.length !== expectedCount) {
    this.invalidate(
      'players',
      `${this.entryType} registration must contain exactly ${expectedCount} player(s).`
    );
  }

  if (this.players && this.players.length > 0) {
    const playerIds = this.players.map((player) =>
      player.toString()
    );

    if (new Set(playerIds).size !== playerIds.length) {
      this.invalidate(
        'players',
        'Duplicate players are not allowed.'
      );
    }
  }

  if (this.entryType === 'SQUAD' && !this.squad) {
    this.invalidate(
      'squad',
      'An existing squad must be selected for Squad registration.'
    );
  }

  if (this.entryType !== 'SQUAD' && this.squad) {
    this.invalidate(
      'squad',
      'Only Squad registrations can have a squad reference.'
    );
  }

  // Confirmed registrations must have a slot
  if (this.status === 'CONFIRMED' && !this.slotNumber) {
    this.invalidate(
      'slotNumber',
      'Confirmed registration must have a slot number.'
    );
  }

  // Non-confirmed registrations cannot have a slot
  if (this.status !== 'CONFIRMED' && this.slotNumber != null) {
    this.invalidate(
      'slotNumber',
      'Only confirmed registrations can have a slot number.'
    );
  }
});

// "My registrations", chat rooms and player stats look up by player.
scrimRegistrationSchema.index({ players: 1, status: 1 });

// Registration lookup and waitlist ordering
scrimRegistrationSchema.index({
  scrim: 1,
  status: 1,
  createdAt: 1
});

module.exports = mongoose.model(
  'ScrimRegistration',
  scrimRegistrationSchema
);
