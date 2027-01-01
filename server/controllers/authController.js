const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { isAdmin } = require('../utils/admin');

function createToken(userId) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is missing. Add it to your .env file.');
  }
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
}

function publicUser(user) {
  return {
    id: user._id,
    username: user.username,
    email: user.email,
    avatarUrl: user.avatar?.url || null,
    isAdmin: isAdmin(user),
    createdAt: user.createdAt
  };
}

exports.register = async (req, res, next) => {
  try {
    const username = String(req.body.username || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!username || !email || !password) {
      return res.status(400).json({ success: false, message: 'Username, email and password are required.' });
    }
    if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
      return res.status(400).json({ success: false, message: 'Username must be 3-24 characters and contain only letters, numbers or underscores.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
    }

    // Usernames are unique ignoring case, so "Admin" can't pose as "admin".
    const existingUser = await User.findOne({ $or: [{ email }, { username }] })
      .collation({ locale: 'en', strength: 2 });
    if (existingUser) {
      return res.status(409).json({ success: false, message: 'Email or username is already registered.' });
    }

    const user = await User.create({ username, email, password });
    return res.status(201).json({
      success: true,
      message: 'Registration successful.',
      token: createToken(user._id.toString()),
      user: publicUser(user)
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'Email or username is already registered.' });
    }
    next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    if (user.isBanned) {
      return res.status(403).json({
        success: false,
        code: 'BANNED',
        message: user.banReason ? `Your account has been banned: ${user.banReason}` : 'Your account has been banned.'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token: createToken(user._id.toString()),
      user: publicUser(user)
    });
  } catch (error) {
    next(error);
  }
};

exports.getMe = async (req, res) => {
  res.status(200).json({ success: true, user: publicUser(req.user) });
};
