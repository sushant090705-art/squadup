const mongoose = require('mongoose');

const Report = require('../models/Report');
const User = require('../models/User');
const Squad = require('../models/Squad');
const Scrim = require('../models/Scrim');
const ChatMessage = require('../models/ChatMessage');
const { isAdmin } = require('../utils/admin');
const { disconnectUser, emitToRoom } = require('../utils/realtime');
const { roomKey } = require('../utils/chatAccess');
const { notify } = require('../utils/notify');

const isId = (value) => mongoose.Types.ObjectId.isValid(String(value || ''));

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// @route GET /api/admin/overview
exports.getOverview = async (req, res, next) => {
  try {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [users, newUsers, squads, scrims, activeScrims, openReports, banned, messages] = await Promise.all([
      User.estimatedDocumentCount(),
      User.countDocuments({ createdAt: { $gte: weekAgo } }),
      Squad.estimatedDocumentCount(),
      Scrim.estimatedDocumentCount(),
      Scrim.countDocuments({ status: { $nin: ['COMPLETED', 'CANCELLED'] } }),
      Report.countDocuments({ status: 'OPEN' }),
      User.countDocuments({ isBanned: true }),
      ChatMessage.countDocuments({ createdAt: { $gte: weekAgo } })
    ]);

    return res.status(200).json({
      success: true,
      overview: { users, newUsers, squads, scrims, activeScrims, openReports, banned, messagesThisWeek: messages }
    });
  } catch (error) {
    return next(error);
  }
};

// @route GET /api/admin/reports?status=OPEN|ACTION_TAKEN|DISMISSED|ALL&page=1
exports.listReports = async (req, res, next) => {
  try {
    const status = ['OPEN', 'ACTION_TAKEN', 'DISMISSED'].includes(req.query.status) ? req.query.status : null;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = 20;
    const filter = status ? { status } : {};

    const [reports, total] = await Promise.all([
      Report.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('reporter', 'username')
        .populate('targetUser', 'username email isBanned avatar')
        .populate('squad', 'squadName')
        .populate('scrim', 'title scrimNumber')
        .populate('reviewedBy', 'username')
        .lean(),
      Report.countDocuments(filter)
    ]);

    return res.status(200).json({ success: true, reports, total, page, pages: Math.ceil(total / limit) });
  } catch (error) {
    return next(error);
  }
};

async function setBan(userId, banned, reason) {
  const update = banned
    ? { isBanned: true, banReason: String(reason || '').trim().slice(0, 300), bannedAt: new Date() }
    : { isBanned: false, banReason: '', bannedAt: null };

  const user = await User.findByIdAndUpdate(userId, update, { returnDocument: 'after' }).select('username email isBanned banReason');
  if (user && banned) disconnectUser(user._id);
  return user;
}

// @route PATCH /api/admin/reports/:id
// body: { status: ACTION_TAKEN|DISMISSED|OPEN, adminNote?, banUser?, deleteMessage? }
exports.reviewReport = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isId(id)) return res.status(400).json({ success: false, message: 'Invalid report.' });

    const { status, banUser, deleteMessage } = req.body || {};
    if (!['OPEN', 'ACTION_TAKEN', 'DISMISSED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Choose a status.' });
    }

    const report = await Report.findById(id);
    if (!report) return res.status(404).json({ success: false, message: 'Report not found.' });

    report.status = status;
    report.adminNote = String(req.body?.adminNote || '').trim().slice(0, 500);
    report.reviewedBy = status === 'OPEN' ? null : req.user._id;
    report.reviewedAt = status === 'OPEN' ? null : new Date();
    await report.save();

    if (banUser === true && report.targetUser) {
      const target = await User.findById(report.targetUser).select('email');
      if (target && !isAdmin(target)) {
        await setBan(report.targetUser, true, report.adminNote || `Report: ${report.reason.toLowerCase()}`);
      }
    }

    if (deleteMessage === true && report.message) {
      const message = await ChatMessage.findByIdAndDelete(report.message);
      if (message) {
        emitToRoom(roomKey({ roomType: message.roomType, roomId: String(message.roomId) }), 'chat:deleted', {
          _id: message._id
        });
      }
    }

    if (status !== 'OPEN') {
      notify([report.reporter], {
        type: 'REPORT_UPDATE',
        title: 'Your report was reviewed',
        body: status === 'ACTION_TAKEN'
          ? 'Thanks for reporting. Our admins took action.'
          : 'Thanks for reporting. Our admins reviewed it and closed it.',
        link: { tab: 'Dashboard' }
      });
    }

    return res.status(200).json({ success: true, message: 'Report updated.' });
  } catch (error) {
    return next(error);
  }
};

// @route GET /api/admin/users?search=&banned=true
exports.listUsers = async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim().slice(0, 50);
    const filter = {};
    if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ username: pattern }, { email: pattern }];
    }
    if (req.query.banned === 'true') filter.isBanned = true;

    const users = await User.find(filter)
      .select('username email avatar isBanned banReason bannedAt createdAt')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const counts = await Report.aggregate([
      { $match: { targetUser: { $in: users.map((user) => user._id) } } },
      { $group: { _id: '$targetUser', reports: { $sum: 1 } } }
    ]);
    const reportsByUser = new Map(counts.map((row) => [String(row._id), row.reports]));

    return res.status(200).json({
      success: true,
      users: users.map((user) => ({
        _id: user._id,
        username: user.username,
        email: user.email,
        avatarUrl: user.avatar?.url || null,
        isBanned: Boolean(user.isBanned),
        banReason: user.banReason || '',
        bannedAt: user.bannedAt,
        createdAt: user.createdAt,
        isAdmin: isAdmin(user),
        reports: reportsByUser.get(String(user._id)) || 0
      }))
    });
  } catch (error) {
    return next(error);
  }
};

// @route PATCH /api/admin/users/:id/ban   body: { banned: boolean, reason? }
exports.banUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isId(id)) return res.status(400).json({ success: false, message: 'Invalid user.' });

    const target = await User.findById(id).select('email');
    if (!target) return res.status(404).json({ success: false, message: 'User not found.' });
    if (isAdmin(target)) {
      return res.status(400).json({ success: false, message: 'Admins cannot be banned here.' });
    }

    const banned = req.body?.banned === true;
    const user = await setBan(id, banned, req.body?.reason);

    return res.status(200).json({
      success: true,
      message: banned ? `${user.username} is banned.` : `${user.username} is unbanned.`,
      user: { _id: user._id, isBanned: user.isBanned, banReason: user.banReason }
    });
  } catch (error) {
    return next(error);
  }
};
