
const PlayerProfile = require('../models/PlayerProfile');

// Create a new player profile
exports.createProfile = async (req, res, next) => {
  try {
    const {
      displayName,
      bio,
      region,
      languages,
      games
    } = req.body;

    // Validate required field
    if (!displayName) {
      return res.status(400).json({
        success: false,
        message: 'Display name is required.'
      });
    }

    // Check whether the user already has a profile
    const existingProfile = await PlayerProfile.findOne({
      user: req.user._id
    });

    if (existingProfile) {
      return res.status(409).json({
        success: false,
        message: 'Player profile already exists.'
      });
    }

    // Create profile linked to authenticated user
    const profile = await PlayerProfile.create({
      user: req.user._id,
      displayName,
      bio,
      region,
      languages,
      games
    });

    return res.status(201).json({
      success: true,
      message: 'Player profile created successfully.',
      profile
    });

  } catch (error) {
    next(error);
  }
};

// Get logged-in user's player profile
exports.getMyProfile = async (req, res, next) => {
  try {
    const profile = await PlayerProfile.findOne({
      user: req.user._id
    });

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Player profile not found.'
      });
    }

    return res.status(200).json({
      success: true,
      profile
    });

  } catch (error) {
    next(error);
  }
};
