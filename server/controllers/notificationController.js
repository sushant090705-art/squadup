const mongoose = require('mongoose');

const Notification = require('../models/Notification');
const PushSubscription = require('../models/PushSubscription');
const { serializeNotification } = require('../utils/notify');
const { isPushConfigured } = require('../utils/webPush');

// GET /api/notifications?limit=20&before=<id>
async function listNotifications(req, res, next) {
  try {
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 50);
    const filter = { user: req.user._id };

    if (req.query.before && mongoose.isValidObjectId(req.query.before)) {
      filter._id = { $lt: req.query.before };
    }

    const [items, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ _id: -1 }).limit(limit + 1).lean(),
      Notification.countDocuments({ user: req.user._id, readAt: null })
    ]);

    return res.status(200).json({
      success: true,
      notifications: items.slice(0, limit).map(serializeNotification),
      hasMore: items.length > limit,
      unreadCount
    });
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/notifications/:id/read
async function markRead(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid notification ID.' });
    }

    await Notification.updateOne(
      { _id: req.params.id, user: req.user._id, readAt: null },
      { $set: { readAt: new Date() } }
    );

    const unreadCount = await Notification.countDocuments({ user: req.user._id, readAt: null });
    return res.status(200).json({ success: true, unreadCount });
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/notifications/read-all
async function markAllRead(req, res, next) {
  try {
    await Notification.updateMany(
      { user: req.user._id, readAt: null },
      { $set: { readAt: new Date() } }
    );
    return res.status(200).json({ success: true, unreadCount: 0 });
  } catch (error) {
    return next(error);
  }
}

// GET /api/notifications/push/config
function pushConfig(req, res) {
  const enabled = isPushConfigured();
  return res.status(200).json({
    success: true,
    enabled,
    publicKey: enabled ? process.env.VAPID_PUBLIC_KEY : null
  });
}

const PUSH_HOSTS = [
  'fcm.googleapis.com',
  'android.googleapis.com',
  'push.services.mozilla.com',
  'notify.windows.com',
  'push.apple.com'
];
const MAX_PUSH_DEVICES = 5;

// POST /api/notifications/push/subscribe  { subscription }
async function subscribePush(req, res, next) {
  try {
    if (!isPushConfigured()) {
      return res.status(503).json({ success: false, message: 'Push notifications are not set up on the server.' });
    }

    const subscription = req.body?.subscription || {};
    const endpoint = String(subscription.endpoint || '');
    const p256dh = String(subscription.keys?.p256dh || '');
    const auth = String(subscription.keys?.auth || '');

    if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || !p256dh || !auth || p256dh.length > 200 || auth.length > 100) {
      return res.status(400).json({ success: false, message: 'Invalid push subscription.' });
    }

    // Only real browser push services: otherwise the server could be made
    // to POST to any address on every notification.
    let host = '';
    try {
      host = new URL(endpoint).hostname.toLowerCase();
    } catch {
      host = '';
    }
    const knownPushHost = PUSH_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
    if (!knownPushHost) {
      return res.status(400).json({ success: false, message: 'Unsupported push service.' });
    }

    // A phone that switched accounts takes over its own subscription.
    await PushSubscription.findOneAndUpdate(
      { endpoint },
      { user: req.user._id, endpoint, keys: { p256dh, auth } },
      { upsert: true, setDefaultsOnInsert: true }
    );

    // Keep at most a handful of devices per player.
    const extra = await PushSubscription.find({ user: req.user._id })
      .sort({ _id: -1 })
      .skip(MAX_PUSH_DEVICES)
      .select('_id')
      .lean();
    if (extra.length) {
      await PushSubscription.deleteMany({ _id: { $in: extra.map((doc) => doc._id) } });
    }

    return res.status(201).json({ success: true, message: 'Phone notifications turned on.' });
  } catch (error) {
    return next(error);
  }
}

// POST /api/notifications/push/unsubscribe  { endpoint }
async function unsubscribePush(req, res, next) {
  try {
    const endpoint = String(req.body?.endpoint || '');
    if (endpoint) {
      await PushSubscription.deleteOne({ endpoint, user: req.user._id });
    }
    return res.status(200).json({ success: true, message: 'Phone notifications turned off.' });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listNotifications,
  markRead,
  markAllRead,
  pushConfig,
  subscribePush,
  unsubscribePush
};
