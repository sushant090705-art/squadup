const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./routes/authRoutes');
const playerProfileRoutes = require('./routes/playerProfileRoutes');
const squadRoutes = require('./routes/squadRoutes');
const scrimRoutes = require('./routes/scrimRoutes');
const uploadRoutes = require('./routes/uploadRoutes');
const chatRoutes = require('./routes/chatRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const statsRoutes = require('./routes/statsRoutes');
const shareRoutes = require('./routes/shareRoutes');
const safetyRoutes = require('./routes/safetyRoutes');
const adminRoutes = require('./routes/adminRoutes');
const playLobbyRoutes = require('./routes/playLobbyRoutes');

const {
  notFound,
  errorHandler
} = require('./middleware/errorHandler');

const app = express();

// Validate all imported middleware and routers
const requiredMiddleware = {
  authRoutes,
  playerProfileRoutes,
  squadRoutes,
  scrimRoutes,
  uploadRoutes,
  chatRoutes,
  notificationRoutes,
  statsRoutes,
  shareRoutes,
  safetyRoutes,
  adminRoutes,
  playLobbyRoutes,
  notFound,
  errorHandler
};

for (const [name, middleware] of Object.entries(requiredMiddleware)) {
  if (typeof middleware !== 'function') {
    throw new TypeError(
      `${name} must export a function, but received ${typeof middleware}. Check its module.exports.`
    );
  }
}

const allowedOrigins = require('./config/allowedOrigins');

// Set TRUST_PROXY=1 when running behind a reverse proxy (Render, Railway, Nginx...)
// so rate limiting sees the real client IP.
// Render sets RENDER=true; without this every player shares the proxy's IP
// and one rate-limit bucket.
if (process.env.TRUST_PROXY) {
  app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);
} else if (process.env.RENDER) {
  app.set('trust proxy', 1);
}

// Security middleware
app.disable('x-powered-by');
app.use(helmet());

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    const error = new Error('This origin is not allowed by CORS.');
    error.statusCode = 403;
    return callback(error);
  }
}));

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please try again later.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts. Please try again in a few minutes.' }
});

// Share pages render PNGs with sharp; keep link previews working but stop loops.
const shareLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: 'Too many requests. Please try again later.'
});

app.use('/api', apiLimiter);
app.use('/share', shareLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// Parse incoming JSON requests
app.use(express.json({ limit: '20kb' }));

// Health check
app.get('/api/health', (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'SquadUp API is running'
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/player-profile', playerProfileRoutes);
app.use('/api/squads', squadRoutes);
app.use('/api/scrims', scrimRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/stats', statsRoutes);
app.use('/share', shareRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/play', playLobbyRoutes);
app.use('/api', safetyRoutes);

// 404 and error handling
app.use(notFound);
app.use(errorHandler);

module.exports = app;