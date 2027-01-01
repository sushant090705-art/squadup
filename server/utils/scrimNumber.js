const Counter = require('../models/Counter');
const Scrim = require('../models/Scrim');

const START_NUMBER = 1000;

// Atomically reserves the next scrim number (1001, 1002, ...).
async function nextScrimNumber() {
  const counter = await Counter.findOneAndUpdate(
    { _id: 'scrim' },
    { $inc: { seq: 1 } },
    { returnDocument: 'after', upsert: true }
  );

  return START_NUMBER + counter.seq;
}

// Gives a number to scrims created before numbering existed.
async function backfillScrimNumbers() {
  const missing = await Scrim.find({
    $or: [{ scrimNumber: { $exists: false } }, { scrimNumber: null }]
  })
    .select('_id')
    .sort({ createdAt: 1 })
    .lean();

  for (const scrim of missing) {
    const scrimNumber = await nextScrimNumber();
    await Scrim.updateOne({ _id: scrim._id }, { $set: { scrimNumber } });
  }

  if (missing.length) {
    console.log(`Assigned scrim numbers to ${missing.length} existing scrim(s).`);
  }
}

module.exports = { nextScrimNumber, backfillScrimNumbers };