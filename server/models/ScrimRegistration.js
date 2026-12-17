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

    entryType: {
      type: String,
      required: true,
      enum: ['SOLO', 'DUO', 'SQUAD']
    },

    // Required only for SQUAD registrations
    squad: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Squad',
      default: null
    },

    // SOLO = 1 player
    // DUO = 2 players
    // SQUAD = 4 players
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
    }
  },
  { timestamps: true }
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
    const playerIds = this.players.map(player => player.toString());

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

  if (this.status === 'CONFIRMED' && !this.slotNumber) {
    this.invalidate(
      'slotNumber',
      'Confirmed registration must have a slot number.'
    );
  }

  if (this.status !== 'CONFIRMED' && this.slotNumber !== null) {
    this.invalidate(
      'slotNumber',
      'Only confirmed registrations can have a slot number.'
    );
  }
});

// Helps retrieve registrations in waitlist order
scrimRegistrationSchema.index({
  scrim: 1,
  status: 1,
  createdAt: 1
});

module.exports = mongoose.model(
  'ScrimRegistration',
  scrimRegistrationSchema
);