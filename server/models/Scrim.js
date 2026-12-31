
const mongoose = require('mongoose');

const scrimSchema = new mongoose.Schema(
  {
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },

    scrimNumber: {
      type: Number,
      unique: true,
      sparse: true,
      index: true
    },

    title: {
      type: String,
      required: [true, 'Scrim title is required.'],
      trim: true,
      minlength: 3,
      maxlength: 80
    },

    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    },

    game: {
      type: String,
      required: true,
      enum: ['BGMI', 'FREE_FIRE', 'COD_MOBILE']
    },

    mode: {
      type: String,
      required: true,
      enum: ['SOLO', 'DUO', 'SQUAD']
    },

    map: {
      type: String,
      trim: true,
      maxlength: 50,
      default: ''
    },

    region: {
      type: String,
      trim: true,
      maxlength: 60,
      default: ''
    },

    startsAt: {
      type: Date,
      required: [true, 'Scrim start time is required.']
    },

    registrationOpensAt: {
      type: Date,
      required: [true, 'Registration opening time is required.']
    },

    registrationClosesAt: {
      type: Date,
      required: [true, 'Registration closing time is required.']
    },

    maxSlots: {
      type: Number,
      required: true,
      min: 1,
      max: 100
    },

    confirmedSlots: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },

    registrationSequence: {
      type: Number,
      default: 0,
      min: 0
    },

    // Encrypted custom-room credentials.
    // Never return these fields in normal Scrim queries.
    roomIdEncrypted: {
      type: String,
      select: false,
      default: null
    },

    roomPasswordEncrypted: {
      type: String,
      select: false,
      default: null
    },

    roomCredentialsUpdatedAt: {
      type: Date,
      default: null
    },

    // Multi-match scrims: points from every match add up.
    matchCount: {
      type: Number,
      min: 1,
      max: 6,
      default: 1
    },

    // Match numbers whose results have been published.
    matchesSubmitted: {
      type: [Number],
      default: []
    },

    // Set once the "starts in 15 minutes" reminder has gone out.
    reminderSentAt: {
      type: Date,
      default: null
    },

    // Result screenshots uploaded by the host (stored on Cloudinary)
    resultScreenshots: {
      type: [{
        url: { type: String, required: true },
        publicId: { type: String, required: true },
        uploadedAt: { type: Date, default: Date.now }
      }],
      default: []
    },

    status: {
      type: String,
      enum: [
        'DRAFT',
        'SCHEDULED',
        'REGISTRATION_OPEN',
        'REGISTRATION_CLOSED',
        'IN_PROGRESS',
        'COMPLETED',
        'CANCELLED'
      ],
      default: 'DRAFT',
      index: true
    }
  },
  {
    timestamps: true
  }
);

// Validate scrim configuration
scrimSchema.pre('validate', function () {
  const slotLimits = {
    SOLO: 100,
    DUO: 50,
    SQUAD: 16
  };

  if (this.mode && slotLimits[this.mode]) {
    this.maxSlots = slotLimits[this.mode];
  }

  if (
    this.registrationOpensAt &&
    this.registrationClosesAt &&
    this.registrationOpensAt >= this.registrationClosesAt
  ) {
    this.invalidate(
      'registrationClosesAt',
      'Registration closing time must be after opening time.'
    );
  }

  if (
    this.registrationClosesAt &&
    this.startsAt &&
    this.registrationClosesAt > this.startsAt
  ) {
    this.invalidate(
      'registrationClosesAt',
      'Registration must close before the scrim starts.'
    );
  }

  if (
    this.registrationOpensAt &&
    this.startsAt &&
    this.registrationOpensAt >= this.startsAt
  ) {
    this.invalidate(
      'registrationOpensAt',
      'Registration must open before the scrim starts.'
    );
  }

  if (this.confirmedSlots > this.maxSlots) {
    this.invalidate(
      'confirmedSlots',
      'Confirmed registrations cannot exceed maximum slots.'
    );
  }
});

module.exports = mongoose.model('Scrim', scrimSchema);
