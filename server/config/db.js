const dns = require('dns');
const mongoose = require('mongoose');

// Some networks/ISPs (and local DNS resolvers on Windows) cannot answer
// the SRV lookups that mongodb+srv:// URIs need ("querySrv ECONNREFUSED").
// In that case retry once with public DNS servers.
const FALLBACK_DNS_SERVERS = ['8.8.8.8', '1.1.1.1'];

function isSrvLookupError(error) {
  return /querySrv|ENOTFOUND|ECONNREFUSED|ETIMEOUT/.test(String(error?.message || ''));
}

async function connectDB() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is missing. Add it to your .env file.');
  }

  // Optional override, e.g. DNS_SERVERS=8.8.8.8,1.1.1.1
  if (process.env.DNS_SERVERS) {
    dns.setServers(process.env.DNS_SERVERS.split(',').map((server) => server.trim()).filter(Boolean));
  }

  let connection;

  try {
    connection = await mongoose.connect(process.env.MONGO_URI);
  } catch (error) {
    if (!process.env.MONGO_URI.startsWith('mongodb+srv://') || !isSrvLookupError(error)) {
      throw error;
    }

    console.warn('MongoDB DNS lookup failed; retrying with public DNS servers.');
    dns.setServers(FALLBACK_DNS_SERVERS);
    connection = await mongoose.connect(process.env.MONGO_URI);
  }

  console.log(`MongoDB connected: ${connection.connection.host}`);
  return connection;
}

module.exports = connectDB;
