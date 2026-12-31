const mongoose = require('mongoose');

const Report = require('../models/Report');
const User = require('../models/User');
const ChatMessage = require('../models/ChatMessage');
const Squad = require('../models/Squad');
const Scrim = require('../models/Scrim');
const { canAccessRoom } = require('../utils/chatAccess');

const { REPORT_REASONS } = Report;
const isId = (value) => mongoose.Types.ObjectId.isValid(String(value || ''));

// @route POST /api/reports
// body: { targetType: USER|MESSAGE|SQUAD|SCRIM, targetId, reason, details? }
exports.createReport = async (req, res, next) => {
  try {
    const { targetType, targetId, reason } = req.body || {};
    const details = String(req.body?.details || '').trim().slice(0, 500);

    if (!['USER', 'MESSAGE', 'SQUAD', 'SCRIM'].includes(targetType) || !isId(targetId)) {
      return res.status(400).json({ success: false, message: 'Choose what you are reporting.' });
    }
    if (!REPORT_REASONS.includes(reason)) {
      return res.status(400).json({ success: false, message: 'Choose a reason for the report.' });
    }

    const report = { reporter: req.user._id, targetType, reason, details };

    if (targetType === 'USER') {
      const user = await User.findById(targetId).select('_id');
      if (!user) return res.status(404).json({ success: false, message: 'Player not found.' });
      report.targetUser = user._id;
    } else if (targetType === 'MESSAGE') {
      const message = await ChatMessage.findById(targetId);
      if (!message) return res.status(404).json({ success: false, message: 'Message not found.' });
      // Only people who could read the message may report it.
      if (!(await canAccessRoom(req.user._id, { roomType: message.roomType, roomId: String(message.roomId) }))) {
        return res.status(403).json({ success: false, message: 'You cannot report this message.' });
      }
      report.message = message._id;
      report.messageText = message.text;
      report.targetUser = message.sender;
    } else if (targetType === 'SQUAD') {
      const squad = await Squad.findById(targetId).select('_id owner');
      if (!squad) return res.status(404).json({ success: false, message: 'Squad not found.' });
      report.squad = squad._id;
      report.targetUser = squad.owner;
    } else {
      const scrim = await Scrim.findById(targetId).select('_id createdBy');
      if (!scrim) return res.status(404).json({ success: false, message: 'Scrim not found.' });
      report.scrim = scrim._id;
      report.targetUser = scrim.createdBy;
    }

    if (report.targetUser && String(report.targetUser) === String(req.user._id)) {
      return res.status(400).json({ success: false, message: 'You cannot report yourself.' });
    }

    // One open report per person per target is enough.
    const duplicate = await Report.findOne({
      reporter: req.user._id,
      targetType,
      status: 'OPEN',
      targetUser: report.targetUser || null,
      message: report.message || null,
      squad: report.squad || null,
      scrim: report.scrim || null
    }).select('_id');

    if (duplicate) {
      return res.status(200).json({ success: true, message: 'You already reported this. Our team will review it.' });
    }

    // Light spam guard.
    const recent = await Report.countDocuments({
      reporter: req.user._id,
      createdAt: { $gte: new Date(Date.now() - 60 * 60 * 1000) }
    });
    if (recent >= 10) {
      return res.status(429).json({ success: false, message: 'Too many reports. Try again later.' });
    }

    await Report.create(report);
    return res.status(201).json({ success: true, message: 'Thanks. The report was sent to the admins.' });
  } catch (error) {
    return next(error);
  }
};

// @route GET /api/blocks
exports.listBlocked = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .select('blockedUsers')
      .populate('blockedUsers', 'username avatar')
      .lean();

    return res.status(200).json({
      success: true,
      blocked: (user?.blockedUsers || []).map((item) => ({
        _id: item._id,
        username: item.username,
        avatarUrl: item.avatar?.url || null
      }))
    });
  } catch (error) {
    return next(error);
  }
};

// @route POST /api/blocks/:userId
exports.blockUser = async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (!isId(userId)) return res.status(400).json({ success: false, message: 'Invalid player.' });
    if (String(userId) === String(req.user._id)) {
      return res.status(400).json({ success: false, message: 'You cannot block yourself.' });
    }

    const exists = await User.exists({ _id: userId });
    if (!exists) return res.status(404).json({ success: false, message: 'Player not found.' });

    await User.updateOne({ _id: req.user._id }, { $addToSet: { blockedUsers: userId } });
    return res.status(200).json({ success: true, message: 'Player blocked. You will not see their chat messages.' });
  } catch (error) {
    return next(error);
  }
};

// @route DELETE /api/blocks/:userId
exports.unblockUser = async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (!isId(userId)) return res.status(400).json({ success: false, message: 'Invalid player.' });

    await User.updateOne({ _id: req.user._id }, { $pull: { blockedUsers: userId } });
    return res.status(200).json({ success: true, message: 'Player unblocked.' });
  } catch (error) {
    return next(error);
  }
};
