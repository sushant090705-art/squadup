
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const authRoutes = require('./routes/authRoutes');
const playerProfileRoutes = require('./routes/playerProfileRoutes');

const {
  notFound,
  errorHandler
} = require('./middleware/errorHandler');

const app = express();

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
  res.status(200).json({
    success: true,
    message: 'SquadUp API is running'
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/player-profile', playerProfileRoutes);

// 404 and error handling (must remain at the bottom)
app.use(notFound);
app.use(errorHandler);

module.exports = app;
