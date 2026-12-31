const mongoose = require('mongoose');

const REPORT_REASONS = ['SPAM', 'ABUSE', 'CHEATING', 'FAKE_RESULTS', 'IMPERSONATION', 'OTHER'];
const REPORT_STATUSES = ['OPEN', 'ACTION_TAKEN', 'DISMISSED'];

const reportSchema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    targetType: { type: String, required: true, enum: ['USER', 'MESSAGE', 'SQUAD', 'SCRIM'] },
    targetUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    message: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatMessage', default: null },
    // Copy of the reported message, kept even if it is deleted later.
    messageText: { type: String, default: '', maxlength: 500 },
    squad: { type: mongoose.Schema.Types.ObjectId, ref: 'Squad', default: null },
    scrim: { type: mongoose.Schema.Types.ObjectId, ref: 'Scrim', default: null },

    reason: { type: String, required: true, enum: REPORT_REASONS },
    details: { type: String, default: '', trim: true, maxlength: 500 },

    status: { type: String, enum: REPORT_STATUSES, default: 'OPEN' },
    adminNote: { type: String, default: '', trim: true, maxlength: 500 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ reporter: 1, targetType: 1, targetUser: 1, message: 1, squad: 1, scrim: 1 });

module.exports = mongoose.model('Report', reportSchema);
module.exports.REPORT_REASONS = REPORT_REASONS;
module.exports.REPORT_STATUSES = REPORT_STATUSES;
