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

async function startServer() {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is missing. Add it to your .env file.');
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