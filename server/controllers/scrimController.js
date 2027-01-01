
const mongoose = require('mongoose');
const Scrim = require('../models/Scrim');
const ScrimRegistration = require('../models/ScrimRegistration');

const {
  TERMINAL_STATUSES,
  computeScrimStatus,
  withComputedStatus,
  statusFilter,
  escapeRegex
} = require('../utils/scrimStatus');

const { nextScrimNumber } = require('../utils/scrimNumber');
const events = require('../utils/notificationEvents');

const ALLOWED_GAMES = ['BGMI', 'FREE_FIRE', 'COD_MOBILE'];
const ALLOWED_MODES = ['SOLO', 'DUO', 'SQUAD'];

const ALLOWED_STATUS_FILTERS = [
  'SCHEDULED',
  'REGISTRATION_OPEN',
  'REGISTRATION_CLOSED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED'
];

// Returns an error message, or null when the dates are valid.
function validateScrimDates(startDate, openingDate, closingDate) {
  if (
    isNaN(startDate.getTime()) ||
    isNaN(openingDate.getTime()) ||
    isNaN(closingDate.getTime())
  ) {
    return 'Please provide valid dates.';
  }

  if (openingDate >= closingDate) {
    return 'Registration closing time must be after opening time.';
  }

  if (closingDate > startDate) {
    return 'Registration must close before the scrim starts.';
  }

  if (openingDate >= startDate) {
    return 'Registration must open before the scrim starts.';
  }

  return null;
}

function isCreator(scrim, user) {
  return scrim.createdBy.toString() === user._id.toString();
}

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

// @desc Create a new scrim
// @route POST /api/scrims
// @access Private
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
      registrationClosesAt,
      matchCount
    } = req.body;

    if (
      !cleanText(title) ||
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

    if (!ALLOWED_GAMES.includes(game)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid game selected.'
      });
    }

    if (!ALLOWED_MODES.includes(mode)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scrim mode selected.'
      });
    }

    const matches = matchCount === undefined || matchCount === '' ? 1 : Number(matchCount);
    if (!Number.isInteger(matches) || matches < 1 || matches > 6) {
      return res.status(400).json({
        success: false,
        message: 'Number of matches must be between 1 and 6.'
      });
    }

    const startDate = new Date(startsAt);
    const openingDate = new Date(registrationOpensAt);
    const closingDate = new Date(registrationClosesAt);

    const dateError = validateScrimDates(
      startDate,
      openingDate,
      closingDate
    );

    if (dateError) {
      return res.status(400).json({
        success: false,
        message: dateError
      });
    }

    if (startDate <= new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Scrim start time must be in the future.'
      });
    }

    // Host creation limits.
    const maxActive = Number(process.env.MAX_ACTIVE_SCRIMS) || 3;
    const maxPerDay = Number(process.env.MAX_SCRIMS_PER_DAY) || 5;
    const now = new Date();

    const [activeCount, last24hCount] = await Promise.all([
      // Count all non-terminal scrims, including ongoing scrims.
      // A scrim stops counting only when completed or cancelled.
      Scrim.countDocuments({
        createdBy: req.user._id,
        status: { $nin: TERMINAL_STATUSES }
      }),

      // Maximum five scrims created in the rolling last 24 hours.
      Scrim.countDocuments({
        createdBy: req.user._id,
        createdAt: {
          $gte: new Date(now.getTime() - 24 * 60 * 60 * 1000)
        }
      })
    ]);

    if (activeCount >= maxActive) {
      return res.status(429).json({
        success: false,
        message: `You can have at most ${maxActive} active scrims at a time. Complete or cancel an existing scrim first.`
      });
    }

    if (last24hCount >= maxPerDay) {
      return res.status(429).json({
        success: false,
        message: `You can create at most ${maxPerDay} scrims in 24 hours. Try again later.`
      });
    }

    const scrimNumber = await nextScrimNumber();

    const scrim = await Scrim.create({
      scrimNumber,
      createdBy: req.user._id,
      title: cleanText(title),
      description: cleanText(description),
      game,
      mode,
      map: cleanText(map),
      region: cleanText(region),
      startsAt: startDate,
      registrationOpensAt: openingDate,
      registrationClosesAt: closingDate,
      matchCount: matches,
      status: 'SCHEDULED'
    });

    return res.status(201).json({
      success: true,
      message: 'Scrim created successfully.',
      scrim: withComputedStatus(scrim)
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


// @desc Get all scrims with filters and pagination
// @route GET /api/scrims
// @access Public
const getAllScrims = async (req, res) => {
  try {
    const {
      game,
      mode,
      region,
      status,
      search,
      createdBy,
      page = 1,
      limit = 10
    } = req.query;

    if (game && !ALLOWED_GAMES.includes(game)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid game filter.'
      });
    }

    if (mode && !ALLOWED_MODES.includes(mode)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid mode filter.'
      });
    }

    if (status && !ALLOWED_STATUS_FILTERS.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status filter.'
      });
    }

    if (createdBy && !mongoose.Types.ObjectId.isValid(createdBy)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid creator filter.'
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

    const now = new Date();
    const filter = {};

    if (game) filter.game = game;
    if (mode) filter.mode = mode;
    if (createdBy) filter.createdBy = createdBy;
    if (status) Object.assign(filter, statusFilter(status, now));

    if (typeof region === 'string' && region.trim()) {
      filter.region = {
        $regex: escapeRegex(region.trim().slice(0, 60)),
        $options: 'i'
      };
    }

    if (typeof search === 'string') {
      const safeSearch = escapeRegex(search.trim().slice(0, 80));

      if (safeSearch) {
        filter.$or = ['title', 'description', 'map'].map((field) => ({
          [field]: {
            $regex: safeSearch,
            $options: 'i'
          }
        }));

        // Searching "1001" or "#1001" also matches the scrim number.
        const numberMatch = search.trim().match(/^#?(\d{1,9})$/);

        if (numberMatch) {
          filter.$or.push({
            scrimNumber: Number(numberMatch[1])
          });
        }
      }
    }

    const skip = (pageNumber - 1) * limitNumber;

    const [scrims, totalScrims] = await Promise.all([
      Scrim.find(filter)
        .populate('createdBy', 'username avatar')
        .sort({
          startsAt: 1,
          createdAt: -1
        })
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
      scrims: scrims.map((scrim) =>
        withComputedStatus(scrim, now)
      )
    });

  } catch (error) {
    console.error('Get All Scrims Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error while fetching scrims.'
    });
  }
};


// @desc Get a single scrim by ID
// @route GET /api/scrims/:id
// @access Public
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
      .populate('createdBy', 'username avatar')
      .lean();

    if (!scrim) {
      return res.status(404).json({
        success: false,
        message: 'Scrim not found.'
      });
    }

    return res.status(200).json({
      success: true,
      scrim: withComputedStatus(scrim)
    });

  } catch (error) {
    console.error('Get Scrim By ID Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error while fetching scrim details.'
    });
  }
};


// @desc Update an existing scrim
// @route PATCH /api/scrims/:id
// @access Private - Creator only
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

    if (!isCreator(scrim, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Only the creator can edit this scrim.'
      });
    }

    if (
      ['CANCELLED', 'COMPLETED', 'IN_PROGRESS'].includes(
        computeScrimStatus(scrim)
      )
    ) {
      return res.status(400).json({
        success: false,
        message: 'This scrim can no longer be edited.'
      });
    }

    const textFields = [
      'title',
      'description',
      'map',
      'region'
    ];

    const dateFields = [
      'startsAt',
      'registrationOpensAt',
      'registrationClosesAt'
    ];

    for (const field of textFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        if (typeof req.body[field] !== 'string') {
          return res.status(400).json({
            success: false,
            message: `${field} must be text.`
          });
        }

        scrim[field] = req.body[field].trim();
      }
    }

    for (const field of dateFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        scrim[field] = new Date(req.body[field]);
      }
    }

    if (Object.prototype.hasOwnProperty.call(req.body, 'matchCount')) {
      const matches = Number(req.body.matchCount);
      if (!Number.isInteger(matches) || matches < 1 || matches > 6) {
        return res.status(400).json({
          success: false,
          message: 'Number of matches must be between 1 and 6.'
        });
      }
      scrim.matchCount = matches;
    }

    // A new start time needs a new 15-minute reminder.
    if (scrim.isModified('startsAt')) {
      scrim.reminderSentAt = null;
    }

    if (!scrim.title) {
      return res.status(400).json({
        success: false,
        message: 'Scrim title is required.'
      });
    }

    const dateError = validateScrimDates(
      new Date(scrim.startsAt),
      new Date(scrim.registrationOpensAt),
      new Date(scrim.registrationClosesAt)
    );

    if (dateError) {
      return res.status(400).json({
        success: false,
        message: dateError
      });
    }

    if (new Date(scrim.startsAt) <= new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Scrim start time must be in the future.'
      });
    }

    await scrim.save();
    await scrim.populate('createdBy', 'username avatar');

    return res.status(200).json({
      success: true,
      message: 'Scrim updated successfully.',
      scrim: withComputedStatus(scrim)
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


// @desc Mark a scrim as CANCELLED
// Final completion is handled only by successful result submission.
// @route PATCH /api/scrims/:id/status
// @access Private - Creator only
const updateScrimStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scrim ID.'
      });
    }

    if (!['COMPLETED', 'CANCELLED'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be COMPLETED or CANCELLED.'
      });
    }

    const scrim = await Scrim.findById(id);

    if (!scrim) {
      return res.status(404).json({
        success: false,
        message: 'Scrim not found.'
      });
    }

    if (!isCreator(scrim, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Only the creator can change this scrim status.'
      });
    }

    const current = computeScrimStatus(scrim);

    if (TERMINAL_STATUSES.includes(current)) {
      return res.status(400).json({
        success: false,
        message: `This scrim is already ${current.toLowerCase()}.`
      });
    }

    // A host must submit final results to complete a scrim.
    if (status === 'COMPLETED') {
      return res.status(400).json({
        success: false,
        message: 'A scrim can only be completed after the host submits final results.'
      });
    }

    scrim.status = status;
    await scrim.save();

    // Players who entered should hear about it, not find out at match time.
    if (status === 'CANCELLED') {
      events.fireAndForget(events.scrimCancelled(scrim));
    }

    await scrim.populate('createdBy', 'username avatar');

    return res.status(200).json({
      success: true,
      message: `Scrim marked as ${status.toLowerCase()}.`,
      scrim: withComputedStatus(scrim)
    });

  } catch (error) {
    console.error('Update Scrim Status Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error while updating scrim status.'
    });
  }
};


// @desc Delete a scrim and all of its registrations
// @route DELETE /api/scrims/:id
// @access Private - Creator only
const deleteScrim = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid scrim ID.'
    });
  }

  const session = await mongoose.startSession();

  try {
    let removedRegistrations = 0;

    await session.withTransaction(async () => {
      const scrim = await Scrim.findById(id).session(session);

      if (!scrim) {
        throw new Error('SCRIM_NOT_FOUND');
      }

      if (!isCreator(scrim, req.user)) {
        throw new Error('NOT_CREATOR');
      }

      // Deleting a played scrim would wipe every player's stats from it.
      if (scrim.status === 'COMPLETED' || (scrim.matchesSubmitted || []).length > 0) {
        throw new Error('SCRIM_HAS_RESULTS');
      }

      const removed = await ScrimRegistration.deleteMany(
        { scrim: scrim._id },
        { session }
      );

      removedRegistrations = removed.deletedCount || 0;

      await Scrim.deleteOne(
        { _id: scrim._id },
        { session }
      );
    });

    return res.status(200).json({
      success: true,
      message: 'Scrim deleted successfully.',
      removedRegistrations
    });

  } catch (error) {
    if (error.message === 'SCRIM_NOT_FOUND') {
      return res.status(404).json({
        success: false,
        message: 'Scrim not found.'
      });
    }

    if (error.message === 'NOT_CREATOR') {
      return res.status(403).json({
        success: false,
        message: 'Only the creator can delete this scrim.'
      });
    }

    if (error.message === 'SCRIM_HAS_RESULTS') {
      return res.status(400).json({
        success: false,
        message: 'This scrim already has results, so it cannot be deleted.'
      });
    }

    console.error('Delete Scrim Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error while deleting scrim.'
    });

  } finally {
    await session.endSession();
  }
};


module.exports = {
  createScrim,
  getAllScrims,
  getScrimById,
  updateScrim,
  updateScrimStatus,
  deleteScrim
};
