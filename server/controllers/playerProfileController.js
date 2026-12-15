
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

    if (!displayName || !displayName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Display name is required.'
      });
    }

    const existingProfile = await PlayerProfile.findOne({
      user: req.user._id
    });

    if (existingProfile) {
      return res.status(409).json({
        success: false,
        message: 'Player profile already exists. Use the update endpoint.'
      });
    }

    const profile = await PlayerProfile.create({
      user: req.user._id,
      displayName: displayName.trim(),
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


// Update logged-in user's existing player profile
exports.updateProfile = async (req, res, next) => {
  try {
    const {
      displayName,
      bio,
      region,
      languages,
      games
    } = req.body;

    const profile = await PlayerProfile.findOne({
      user: req.user._id
    });

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Player profile not found. Create your profile first.'
      });
    }

    if (displayName !== undefined) {
      if (!displayName.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Display name cannot be empty.'
        });
      }

      profile.displayName = displayName.trim();
    }

    if (bio !== undefined) profile.bio = bio;
    if (region !== undefined) profile.region = region;
    if (languages !== undefined) profile.languages = languages;
    if (games !== undefined) profile.games = games;

    await profile.save();

    return res.status(200).json({
      success: true,
      message: 'Player profile updated successfully.',
      profile
    });

  } catch (error) {
    next(error);
  }
};
