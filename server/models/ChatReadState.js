const mongoose = require('mongoose');

// When a user last read a chat room; used for unread counts.
const chatReadStateSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    roomType: { type: String, required: true, enum: ['SQUAD', 'SCRIM', 'PLAY'] },
    roomId: { type: mongoose.Schema.Types.ObjectId, required: true },
    lastReadAt: { type: Date, required: true }
  },
  { timestamps: false }
);

chatReadStateSchema.index({ user: 1, roomType: 1, roomId: 1 }, { unique: true });

module.exports = mongoose.model('ChatReadState', chatReadStateSchema);
