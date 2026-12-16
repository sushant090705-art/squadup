
const mongoose = require('mongoose');
const Scrim = require('../models/Scrim');

// @desc    Create a new scrim
// @route   POST /api/scrims
// @access  Private
const createScrim = async (req, res) => {
  try {
    const {
      title,
      description,
      game,
      mode,
      map,
      region,
      startsAt,
      registrationOpensAt,
      registrationClosesAt
    } = req.body;

    if (
      !title ||
      !game ||
      !mode ||
      !startsAt ||
      !registrationOpensAt ||
      !registrationClosesAt
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required scrim details.'
      });
    }

    const allowedGames = ['BGMI', 'FREE_FIRE', 'COD_MOBILE'];
    const allowedModes = ['SOLO', 'DUO', 'SQUAD'];

    if (!allowedGames.includes(game)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid game selected.'
      });
    }

    if (!allowedModes.includes(mode)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scrim mode selected.'
      });
    }

    const startDate = new Date(startsAt);
    const openingDate = new Date(registrationOpensAt);
    const closingDate = new Date(registrationClosesAt);

    if (
      isNaN(startDate.getTime()) ||
      isNaN(openingDate.getTime()) ||
      isNaN(closingDate.getTime())
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid dates.'
      });
    }

    if (openingDate >= closingDate) {
      return res.status(400).json({
        success: false,
        message: 'Registration closing time must be after opening time.'
      });
    }

    if (closingDate > startDate) {
      return res.status(400).json({
        success: false,
        message: 'Registration must close before the scrim starts.'
      });
    }

    if (openingDate >= startDate) {
      return res.status(400).json({
        success: false,
        message: 'Registration must open before the scrim starts.'
      });
    }

    const scrim = await Scrim.create({
      createdBy: req.user._id,
      title: title.trim(),
      description,
      game,
      mode,
      map,
      region,
      startsAt: startDate,
      registrationOpensAt: openingDate,
      registrationClosesAt: closingDate,
      status: 'DRAFT'
    });

    return res.status(201).json({
      success: true,
      message: 'Scrim created successfully.',
      scrim
    });

  } catch (error) {
    console.error('Create Scrim Error:', error);

    if (error instanceof mongoose.Error.ValidationError) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Server error while creating scrim.'
    });
  }
};


// @desc    Get all scrims with filters and pagination
// @route   GET /api/scrims
// @access  Public
const getAllScrims = async (req, res) => {
  try {
    const {
      game,
      mode,
      region,
      status,
      search,
      page = 1,
      limit = 10
    } = req.query;

    const allowedGames = ['BGMI', 'FREE_FIRE', 'COD_MOBILE'];
    const allowedModes = ['SOLO', 'DUO', 'SQUAD'];

    const allowedStatuses = [
      'DRAFT',
      'SCHEDULED',
      'REGISTRATION_OPEN',
      'REGISTRATION_CLOSED',
      'IN_PROGRESS',
      'COMPLETED',
      'CANCELLED'
    ];

    if (game && !allowedGames.includes(game)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid game filter.'
      });
    }

    if (mode && !allowedModes.includes(mode)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid mode filter.'
      });
    }

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status filter.'
      });
    }

    const pageNumber = Number(page);
    const limitNumber = Number(limit);

    if (
      !Number.isInteger(pageNumber) ||
      !Number.isInteger(limitNumber) ||
      pageNumber < 1 ||
      limitNumber < 1 ||
      limitNumber > 50
    ) {
      return res.status(400).json({
        success: false,
        message: 'Page must be at least 1 and limit must be between 1 and 50.'
      });
    }

    const filter = {};

    if (game) filter.game = game;
    if (mode) filter.mode = mode;
    if (status) filter.status = status;

    if (region) {
      filter.region = {
        $regex: region,
        $options: 'i'
      };
    }

    if (search) {
      const safeSearch = search.trim().slice(0, 80);

      if (safeSearch) {
        filter.$or = [
          {
            title: {
              $regex: safeSearch,
              $options: 'i'
            }
          },
          {
            description: {
              $regex: safeSearch,
              $options: 'i'
            }
          },
          {
            map: {
              $regex: safeSearch,
              $options: 'i'
            }
          }
        ];
      }
    }

    const skip = (pageNumber - 1) * limitNumber;

    const [scrims, totalScrims] = await Promise.all([
      Scrim.find(filter)
        .populate('createdBy', 'username')
        .sort({ startsAt: 1, createdAt: -1 })
        .skip(skip)
        .limit(limitNumber)
        .lean(),

      Scrim.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      count: scrims.length,
      pagination: {
        totalScrims,
        currentPage: pageNumber,
        totalPages: Math.ceil(totalScrims / limitNumber),
        hasNextPage: pageNumber * limitNumber < totalScrims,
        hasPrevPage: pageNumber > 1
      },
      scrims
    });

  } catch (error) {
    console.error('Get All Scrims Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error while fetching scrims.'
    });
  }
};


// @desc    Get a single scrim by ID
// @route   GET /api/scrims/:id
// @access  Public
const getScrimById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scrim ID.'
      });
    }

    const scrim = await Scrim.findById(id)
      .populate('createdBy', 'username')
      .lean();

    if (!scrim) {
      return res.status(404).json({
        success: false,
        message: 'Scrim not found.'
      });
    }

    return res.status(200).json({
      success: true,
      scrim
    });

  } catch (error) {
    console.error('Get Scrim By ID Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error while fetching scrim details.'
    });
  }
};


// @desc    Update an existing scrim
// @route   PATCH /api/scrims/:id
// @access  Private - Creator only
const updateScrim = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scrim ID.'
      });
    }

    const scrim = await Scrim.findById(id);

    if (!scrim) {
      return res.status(404).json({
        success: false,
        message: 'Scrim not found.'
      });
    }

    if (scrim.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the creator can edit this scrim.'
      });
    }

    if (
      ['CANCELLED', 'COMPLETED', 'IN_PROGRESS'].includes(scrim.status)
    ) {
      return res.status(400).json({
        success: false,
        message: 'This scrim can no longer be edited.'
      });
    }

    const allowedFields = [
      'title',
      'description',
      'map',
      'region',
      'startsAt',
      'registrationOpensAt',
      'registrationClosesAt'
    ];

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        scrim[field] = req.body[field];
      }
    }

    if (typeof scrim.title !== 'string' || !scrim.title.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Scrim title is required.'
      });
    }

    const startDate = new Date(scrim.startsAt);
    const openingDate = new Date(scrim.registrationOpensAt);
    const closingDate = new Date(scrim.registrationClosesAt);

    if (
      isNaN(startDate.getTime()) ||
      isNaN(openingDate.getTime()) ||
      isNaN(closingDate.getTime())
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid dates.'
      });
    }

    if (openingDate >= closingDate) {
      return res.status(400).json({
        success: false,
        message: 'Registration closing time must be after opening time.'
      });
    }

    if (closingDate > startDate) {
      return res.status(400).json({
        success: false,
        message: 'Registration must close before the scrim starts.'
      });
    }

    if (openingDate >= startDate) {
      return res.status(400).json({
        success: false,
        message: 'Registration must open before the scrim starts.'
      });
    }

    scrim.title = scrim.title.trim();

    await scrim.save();

    return res.status(200).json({
      success: true,
      message: 'Scrim updated successfully.',
      scrim
    });

  } catch (error) {
    console.error('Update Scrim Error:', error);

    if (error instanceof mongoose.Error.ValidationError) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Server error while updating scrim.'
    });
  }
};


module.exports = {
  createScrim,
  getAllScrims,
  getScrimById,
  updateScrim
};
