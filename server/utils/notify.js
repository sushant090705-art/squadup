const Notification = require('../models/Notification');
const { emitToUsers } = require('./realtime');
const { sendPushToUsers } = require('./webPush');

function serializeNotification(notification) {
  return {
    _id: notification._id,
    type: notification.type,
    title: notification.title,
    body: notification.body,
    link: notification.link || {},
    read: Boolean(notification.readAt),
    createdAt: notification.createdAt
  };
}

// Save a notification for each user, push it live to open tabs and,
// when web push is configured, to their phones. Never throws: a failed
// notification must not break the action that triggered it.
async function notify(userIds, { type, title, body = '', link = {} }, { exclude = [] } = {}) {
  try {
    const skip = new Set(exclude.map(String));
    const recipients = [...new Set((userIds || []).map(String))].filter((id) => id && !skip.has(id));
    if (!recipients.length) return [];

    const docs = await Notification.insertMany(
      recipients.map((user) => ({ user, type, title, body, link }))
    );

    docs.forEach((doc) => {
      emitToUsers([doc.user], 'notification:new', serializeNotification(doc));
    });

    sendPushToUsers(recipients, { title, body, link }).catch((error) => {
      console.error('Web push failed:', error.message);
    });

    return docs;
  } catch (error) {
    console.error('Notify failed:', error.message);
    return [];
  }
}

module.exports = { notify, serializeNotification };
