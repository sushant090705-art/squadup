
const PlayerProfile = require('../models/PlayerProfile');

// Escape special regex characters in search input
const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};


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
      if (typeof displayName !== 'string' || !displayName.trim()) {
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


// Get all public player profiles with search and filters
exports.getAllPlayers = async (req, res, next) => {
  try {
    const { page = 1, limit = 12 } = req.query;

    const currentPage = Math.max(parseInt(page, 10) || 1, 1);
    const pageLimit = Math.min(
      Math.max(parseInt(limit, 10) || 12, 1),
      50
    );

    const filter = {};
    // Query values must be plain strings: ?role[$ne]=x would be a Mongo operator.
    const text = (value) => (typeof value === 'string' ? value : '');
    const search = text(req.query.search);
    const game = text(req.query.game);
    const role = text(req.query.role);
    const region = text(req.query.region);
    const preferredMode = text(req.query.preferredMode);

    // Search by display name, in-game name, or region
    if (search && search.trim()) {
      const searchRegex = new RegExp(
        escapeRegex(search.trim()),
        'i'
      );

      filter.$or = [
        { displayName: searchRegex },
        { 'games.inGameName': searchRegex },
        { region: searchRegex }
      ];
    }

    // Filter by game
    if (game) {
      filter['games.game'] = game;
    }

    // Filter by player role
    if (role) {
      filter['games.role'] = role;
    }

    // Filter by region
    if (region) {
      filter.region = new RegExp(
        escapeRegex(region.trim()),
        'i'
      );
    }

    // Filter by preferred game mode
    if (preferredMode) {
      filter['games.preferredMode'] = preferredMode;
    }

    const totalPlayers = await PlayerProfile.countDocuments(filter);

    const profiles = await PlayerProfile.find(filter)
      .select('-__v')
      .populate('user', 'avatar')
      .sort({ createdAt: -1 })
      .skip((currentPage - 1) * pageLimit)
      .limit(pageLimit)
      .lean();

    // Keep in-game IDs private. The user's id is shared (it is public in
    // chats anyway) because picking a Duo teammate needs it.
    const players = profiles.map(({ user, ...profile }) => ({
      ...profile,
      games: (profile.games || []).map(({ playerId, ...gameInfo }) => gameInfo),
      userId: user?._id || null,
      avatarUrl: user?.avatar?.url || null
    }));

    return res.status(200).json({
      success: true,
      message: 'Player profiles fetched successfully.',
      pagination: {
        totalPlayers,
        currentPage,
        totalPages: Math.ceil(totalPlayers / pageLimit),
        pageLimit
      },
      players
    });

  } catch (error) {
    next(error);
  }
};
