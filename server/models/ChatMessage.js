const mongoose = require('mongoose');

const CHAT_ROOM_TYPES = ['SQUAD', 'SCRIM', 'PLAY'];
const CHAT_MESSAGE_MAX_LENGTH = 500;

const chatMessageSchema = new mongoose.Schema(
  {
    // SQUAD chat belongs to a Squad, SCRIM chat to a Scrim lobby,
    // PLAY chat to a TDM/WOW PlayLobby.
    roomType: {
      type: String,
      required: true,
      enum: CHAT_ROOM_TYPES
    },

    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },

    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },

    text: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: CHAT_MESSAGE_MAX_LENGTH
    }
  },
  { timestamps: true }
);

// History is read newest-first per room.
chatMessageSchema.index({ roomType: 1, roomId: 1, createdAt: -1 });

module.exports = mongoose.model('ChatMessage', chatMessageSchema);
module.exports.CHAT_ROOM_TYPES = CHAT_ROOM_TYPES;
module.exports.CHAT_MESSAGE_MAX_LENGTH = CHAT_MESSAGE_MAX_LENGTH;
