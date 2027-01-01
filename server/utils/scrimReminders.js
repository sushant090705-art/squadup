const Scrim = require('../models/Scrim');
const { scrimReminder } = require('./notificationEvents');

const REMINDER_MINUTES = 15;
const CHECK_EVERY_MS = 60 * 1000;

// Send the "starts in 15 minutes" reminder once per scrim. Each scrim is
// claimed atomically, so two server instances never send it twice.
async function sendDueReminders(now = new Date()) {
  const windowEnd = new Date(now.getTime() + REMINDER_MINUTES * 60 * 1000);
  let sent = 0;

  for (let i = 0; i < 20; i += 1) {
    const scrim = await Scrim.findOneAndUpdate(
      {
        reminderSentAt: null,
        status: { $nin: ['DRAFT', 'CANCELLED', 'COMPLETED'] },
        startsAt: { $gt: now, $lte: windowEnd }
      },
      { $set: { reminderSentAt: now } },
      { returnDocument: 'after' }
    ).select('title scrimNumber createdBy startsAt').lean();

    if (!scrim) break;
    await scrimReminder(scrim);
    sent += 1;
  }

  return sent;
}

// Note: on hosts that sleep when idle (Render free plan) reminders are
// only sent while the server is awake.
function startScrimReminders() {
  const timer = setInterval(() => {
    sendDueReminders().catch((error) => console.error('Scrim reminders failed:', error.message));
  }, CHECK_EVERY_MS);
  timer.unref();
  sendDueReminders().catch(() => {});
  return timer;
}

module.exports = { startScrimReminders, sendDueReminders, REMINDER_MINUTES };
