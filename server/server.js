require('dotenv').config();

const http = require('http');

const app = require('./app');
const connectDB = require('./config/db');
const initChatSocket = require('./socket');
const { startScrimReminders } = require('./utils/scrimReminders');
const { backfillScrimNumbers } = require('./utils/scrimNumber');
const { startKeepAlive } = require('./utils/keepAlive');
const { startPlayLobbyCleanup } = require('./utils/playLobbyCleanup');

const PORT = Number(process.env.PORT) || 5000;

// A stray failed promise should be logged, not take the whole server down.
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});

async function startServer() {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is missing. Add it to your .env file.');
    }
    if (process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.startsWith('replace_this')) {
      console.warn('WARNING: JWT_SECRET is short or the example value. Anyone who guesses it can sign in as any player. Use a long random secret.');
    }

    await connectDB();

    try {
      await backfillScrimNumbers();
    } catch (error) {
      console.error('Scrim number backfill failed:', error.message);
    }

    // Express and the Socket.IO chat share one HTTP server and port.
    const httpServer = http.createServer(app);
    initChatSocket(httpServer);
    startScrimReminders();
    startKeepAlive();
    startPlayLobbyCleanup();

    httpServer.listen(PORT, () => {
      console.log(`SquadUp API running on http://localhost:${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

startServer();