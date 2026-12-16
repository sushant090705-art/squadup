
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const authRoutes = require('./routes/authRoutes');
const playerProfileRoutes = require('./routes/playerProfileRoutes');
const squadRoutes = require('./routes/squadRoutes');
const scrimRoutes = require('./routes/scrimRoutes');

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

const allowedOrigins = (
  process.env.CLIENT_URL ||
  'http://localhost:5173,http://localhost:3000'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// Security middleware
app.disable('x-powered-by');
app.use(helmet());

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(
      new Error('This origin is not allowed by CORS.')
    );
  }
}));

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

// 404 and error handling
app.use(notFound);
app.use(errorHandler);

module.exports = app;
