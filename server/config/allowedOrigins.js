// Frontend origins allowed to call the API and open chat sockets.
const allowedOrigins = (
  process.env.CLIENT_URL ||
  'http://localhost:5173,http://localhost:3000'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

module.exports = allowedOrigins;
