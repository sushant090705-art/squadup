const webpush = require('web-push');

const PushSubscription = require('../models/PushSubscription');

let configured = null;

// Push is optional: it turns on only when all three VAPID values are set.
function isPushConfigured() {
  if (configured !== null) return configured;

  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT) {
    configured = false;
    return configured;
  }

  try {
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    configured = true;
  } catch (error) {
    console.error('Web push disabled: invalid VAPID settings.', error.message);
    configured = false;
  }

  return configured;
}

function linkToPath(link = {}) {
  if (link.path) return link.path;
  if (link.scrimId && link.tab === 'Leaderboard') return `/scrims/${link.scrimId}/leaderboard`;
  const query = new URLSearchParams();
  if (link.tab) query.set('tab', link.tab);
  if (link.scrimId) query.set('scrim', String(link.scrimId));
  const qs = query.toString();
  return `/dashboard${qs ? `?${qs}` : ''}`;
}

async function sendPushToUsers(userIds, { title, body, link }) {
  if (!isPushConfigured() || !userIds?.length) return;

  const subscriptions = await PushSubscription.find({ user: { $in: userIds } }).lean();
  if (!subscriptions.length) return;

  const payload = JSON.stringify({ title, body, url: linkToPath(link) });

  await Promise.all(subscriptions.map(async (subscription) => {
    try {
      await webpush.sendNotification(
        { endpoint: subscription.endpoint, keys: subscription.keys },
        payload,
        { TTL: 60 * 60 }
      );
    } catch (error) {
      // 404/410: the browser dropped this subscription.
      if (error.statusCode === 404 || error.statusCode === 410) {
        await PushSubscription.deleteOne({ _id: subscription._id });
      }
    }
  }));
}

module.exports = { isPushConfigured, sendPushToUsers, linkToPath };
