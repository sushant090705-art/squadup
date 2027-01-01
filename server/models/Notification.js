const mongoose = require('mongoose');

const NOTIFICATION_TYPES = [
  'SCRIM_REQUEST',
  'SCRIM_ACCEPTED',
  'SCRIM_REJECTED',
  'SCRIM_PROMOTED',
  'ROOM_CREDENTIALS',
  'SCRIM_RESULTS',
  'SCRIM_REMINDER',
  'SCRIM_CANCELLED',
  'SQUAD_REQUEST',
  'SQUAD_ACCEPTED',
  'SQUAD_REJECTED',
  'SQUAD_REMOVED',
  'SQUAD_OWNER',
  'PLAY_JOINED',
  'PLAY_LEFT',
  'PLAY_CLOSED',
  'PLAY_RESULT',
  'REPORT_UPDATE',
  'SYSTEM'
];

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },

    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      required: true
    },

    title: { type: String, required: true, trim: true, maxlength: 120 },
    body: { type: String, trim: true, maxlength: 300, default: '' },

    // Where a click should take the user in the app.
    link: {
      tab: { type: String, default: null },
      scrimId: { type: mongoose.Schema.Types.ObjectId, default: null },
      squadId: { type: mongoose.Schema.Types.ObjectId, default: null },
      path: { type: String, default: null }
    },

    readAt: { type: Date, default: null }
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, readAt: 1 });
// Old notifications clean themselves up after 60 days.
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 24 * 60 * 60 });

module.exports = mongoose.model('Notification', notificationSchema);
module.exports.NOTIFICATION_TYPES = NOTIFICATION_TYPES;
