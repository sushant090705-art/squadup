
const mongoose = require('mongoose');

const squadJoinRequestSchema = new mongoose.Schema(
  {
    // Squad for which the player is requesting membership.
    squad: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Squad',
      required: true,
      index: true
    },

    // User who wants to join the squad.
    player: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },

    // Optional introduction from the player.
    message: {
      type: String,
      trim: true,
      maxlength: 300,
      default: ''
    },

    // Request approval status.
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'],
      default: 'PENDING',
      index: true
    },

    // User who reviewed the request.
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },

    reviewedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

// Prevent duplicate pending requests from the same player
// to the same squad. Historical requests remain allowed.
squadJoinRequestSchema.index(
  { squad: 1, player: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: 'PENDING'
    }
  }
);

module.exports = mongoose.model(
  'SquadJoinRequest',
  squadJoinRequestSchema
);
