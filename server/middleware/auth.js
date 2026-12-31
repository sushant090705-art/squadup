const jwt = require('jsonwebtoken');
const User = require('../models/User');

module.exports = async function protect(req, res, next) {
  // A missing secret is a server configuration problem, not a bad token.
  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is missing. Add it to your .env file.');
    return res.status(500).json({
      success: false,
      message: 'Server configuration error.'
    });
  }

  const header = req.headers.authorization || '';

  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Provide a Bearer token.'
    });
  }

  let payload;

  try {
    payload = jwt.verify(header.slice(7), process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token.'
    });
  }

  try {
    const user = await User.findById(payload.sub);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User account not found.'
      });
    }

    if (user.isBanned) {
      return res.status(403).json({
        success: false,
        code: 'BANNED',
        message: user.banReason
          ? `Your account has been banned: ${user.banReason}`
          : 'Your account has been banned.'
      });
    }

    req.user = user;
    return next();
  } catch (error) {
    // Database or other unexpected failure: let the error handler respond.
    return next(error);
  }
};