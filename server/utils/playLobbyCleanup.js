const PlayLobby = require('../models/PlayLobby');
const ChatMessage = require('../models/ChatMessage');
const ChatReadState = require('../models/ChatReadState');
const { deleteImage } = require('../config/cloudinary');

const { LOBBY_CLEANUP_MS } = PlayLobby;
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;

// Deletes TDM/WOW lobbies that ended over a week ago, with their result
// screenshots on Cloudinary and their lobby chat.
async function cleanupOldPlayLobbies() {
  const before = new Date(Date.now() - LOBBY_CLEANUP_MS);
  const old = await PlayLobby.find({
    $or: [
      { status: 'OPEN', expiresAt: { $lt: before } },
      { status: 'CLOSED', endedAt: { $lt: before } }
    ]
  })
    .select('_id results.publicId')
    .limit(200)
    .lean();

  if (!old.length) return 0;

  const ids = old.map((lobby) => lobby._id);
  old.forEach((lobby) => (lobby.results || []).forEach((result) => deleteImage(result.publicId)));

  await Promise.all([
    ChatMessage.deleteMany({ roomType: 'PLAY', roomId: { $in: ids } }),
    ChatReadState.deleteMany({ roomType: 'PLAY', roomId: { $in: ids } }),
    PlayLobby.deleteMany({ _id: { $in: ids } })
  ]);

  return ids.length;
}

function startPlayLobbyCleanup() {
  const run = () => cleanupOldPlayLobbies().catch((error) => {
    console.error('Play lobby cleanup failed:', error.message);
  });

  run();
  const timer = setInterval(run, CHECK_EVERY_MS);
  timer.unref();
  return timer;
}

module.exports = { cleanupOldPlayLobbies, startPlayLobbyCleanup };
