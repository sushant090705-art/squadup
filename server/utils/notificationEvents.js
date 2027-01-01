// One function per app event that should notify someone. Controllers call
// these after their own work has succeeded; all of them are best-effort.
const Scrim = require('../models/Scrim');
const ScrimRegistration = require('../models/ScrimRegistration');
const { notify } = require('./notify');

function scrimLabel(scrim) {
  return scrim?.scrimNumber ? `${scrim.title} #${scrim.scrimNumber}` : scrim?.title || 'your scrim';
}

async function loadScrim(scrimId) {
  return Scrim.findById(scrimId).select('title scrimNumber createdBy').lean();
}

async function scrimRequestReceived(registration, requesterName) {
  const scrim = await loadScrim(registration.scrim);
  if (!scrim) return;
  await notify([scrim.createdBy], {
    type: 'SCRIM_REQUEST',
    title: 'New scrim registration',
    body: `${requesterName || 'A player'} requested to join ${scrimLabel(scrim)}.`,
    link: { tab: 'Scrims', scrimId: scrim._id }
  });
}

async function registrationReviewed(scrimId, registration, action, promotedRegistration) {
  const scrim = await loadScrim(scrimId);
  if (!scrim || !registration) return;

  if (action === 'ACCEPT') {
    await notify(registration.players, {
      type: 'SCRIM_ACCEPTED',
      title: 'Registration accepted',
      body: `You are confirmed for ${scrimLabel(scrim)} · Slot #${registration.slotNumber}.`,
      link: { tab: 'My Registrations', scrimId: scrim._id }
    });
  }

  if (action === 'REJECT') {
    await notify(registration.players, {
      type: 'SCRIM_REJECTED',
      title: 'Registration rejected',
      body: `The host did not accept your entry for ${scrimLabel(scrim)}.`,
      link: { tab: 'My Registrations', scrimId: scrim._id }
    });
  }

  if (promotedRegistration?.status === 'CONFIRMED') {
    await notify(promotedRegistration.players, {
      type: 'SCRIM_PROMOTED',
      title: 'You got a slot!',
      body: `A slot opened up in ${scrimLabel(scrim)} · Slot #${promotedRegistration.slotNumber}.`,
      link: { tab: 'My Registrations', scrimId: scrim._id }
    });
  }
}

async function confirmedPlayerIds(scrimId) {
  const registrations = await ScrimRegistration.find({ scrim: scrimId, status: 'CONFIRMED' })
    .select('players')
    .lean();
  return registrations.flatMap((registration) => registration.players);
}

async function roomCredentialsShared(scrim) {
  const players = await confirmedPlayerIds(scrim._id);
  await notify(players, {
    type: 'ROOM_CREDENTIALS',
    title: 'Room details updated',
    body: `The host added room ID and password for ${scrimLabel(scrim)}. They unlock 15 minutes before the start.`,
    link: { tab: 'My Registrations', scrimId: scrim._id }
  });
}

async function resultsPublished(scrimId, { matchNumber = 1, matchCount = 1, final = true } = {}) {
  const scrim = await loadScrim(scrimId);
  if (!scrim) return;
  const players = await confirmedPlayerIds(scrimId);
  const multi = matchCount > 1;

  await notify(players, {
    type: 'SCRIM_RESULTS',
    title: final ? 'Final results are out' : `Match ${matchNumber} results are out`,
    body: final
      ? `Check the ${multi ? 'overall ' : ''}leaderboard for ${scrimLabel(scrim)}.`
      : `Live standings updated after match ${matchNumber} of ${matchCount} in ${scrimLabel(scrim)}.`,
    link: { tab: 'Leaderboard', scrimId: scrim._id }
  }, { exclude: [scrim.createdBy] });
}

// Everyone still entered (confirmed, waiting or on the waitlist).
async function enteredPlayerIds(scrimId) {
  const registrations = await ScrimRegistration.find({
    scrim: scrimId,
    status: { $in: ['PENDING', 'CONFIRMED', 'WAITLISTED'] }
  })
    .select('players')
    .lean();
  return registrations.flatMap((registration) => registration.players);
}

async function scrimCancelled(scrim) {
  const players = await enteredPlayerIds(scrim._id);
  await notify(players, {
    type: 'SCRIM_CANCELLED',
    title: 'Scrim cancelled',
    body: `The host cancelled ${scrimLabel(scrim)}.`,
    link: { tab: 'My Registrations', scrimId: scrim._id }
  }, { exclude: [scrim.createdBy] });
}

async function scrimReminder(scrim) {
  const players = await confirmedPlayerIds(scrim._id);
  await notify([...players, scrim.createdBy], {
    type: 'SCRIM_REMINDER',
    title: 'Match starts in 15 minutes',
    body: `${scrimLabel(scrim)} is about to begin. Get ready and check the room details.`,
    link: { tab: 'My Registrations', scrimId: scrim._id }
  });
}

async function squadRequestReceived(squad, requesterName) {
  await notify([squad.owner], {
    type: 'SQUAD_REQUEST',
    title: 'New squad join request',
    body: `${requesterName || 'A player'} wants to join ${squad.squadName}.`,
    link: { tab: 'My Squad', squadId: squad._id }
  });
}

async function squadRequestReviewed(squad, playerId, accepted) {
  await notify([playerId], {
    type: accepted ? 'SQUAD_ACCEPTED' : 'SQUAD_REJECTED',
    title: accepted ? 'Welcome to the squad!' : 'Squad request declined',
    body: accepted
      ? `You are now a member of ${squad.squadName}.`
      : `${squad.squadName} did not accept your request.`,
    link: { tab: accepted ? 'My Squad' : 'Find Squads', squadId: squad._id }
  });
}

async function squadMemberRemoved(squad, memberId) {
  await notify([memberId], {
    type: 'SQUAD_REMOVED',
    title: 'Removed from squad',
    body: `You were removed from ${squad.squadName}.`,
    link: { tab: 'Find Squads' }
  });
}

async function squadOwnershipTransferred(squad, newOwnerId, oldOwnerName) {
  await notify([newOwnerId], {
    type: 'SQUAD_OWNER',
    title: 'You now own the squad',
    body: `${oldOwnerName || 'The owner'} made you the owner of ${squad.squadName}.`,
    link: { tab: 'My Squad', squadId: squad._id }
  });
}

// Wrap so a slow or failing notification never delays the HTTP response.
function fireAndForget(promise) {
  Promise.resolve(promise).catch((error) => console.error('Notification event failed:', error.message));
}

module.exports = {
  fireAndForget,
  scrimRequestReceived,
  registrationReviewed,
  roomCredentialsShared,
  resultsPublished,
  scrimReminder,
  scrimCancelled,
  squadOwnershipTransferred,
  squadRequestReceived,
  squadRequestReviewed,
  squadMemberRemoved
};
