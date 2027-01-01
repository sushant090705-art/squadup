
const mongoose = require('mongoose');

const Scrim = require('../models/Scrim');
const ScrimRegistration = require('../models/ScrimRegistration');
const PlayerProfile = require('../models/PlayerProfile');
const Squad = require('../models/Squad');
const events = require('../utils/notificationEvents');

const {
  TERMINAL_STATUSES,
  withComputedStatus
} = require('../utils/scrimStatus');

// Find the smallest slot number not used by a confirmed registration.
async function findFreeSlot(session, scrimId, maxSlots) {
  const occupied = await ScrimRegistration.find({
    scrim: scrimId,
    status: 'CONFIRMED'
  })
    .select('slotNumber')
    .session(session);

  const used = new Set(
    occupied.map((item) => item.slotNumber).filter(Number.isInteger)
  );

  for (let slot = 1; slot <= maxSlots; slot++) {
    if (!used.has(slot)) return slot;
  }

  return null;
}

/*
 * Release a registration and promote the oldest waitlisted registration.
 * Must run inside a transaction.
 */
async function releaseRegistration({
  session,
  scrim,
  registration,
  newStatus
}) {
  const now = new Date();
  const wasConfirmed = registration.status === 'CONFIRMED';

  const sequenceUpdate = await Scrim.findOneAndUpdate(
    { _id: scrim._id },
    { $inc: { registrationSequence: 1 } },
    { returnDocument: 'after', session }
  );

  if (!sequenceUpdate) {
    throw new Error('SCRIM_NOT_FOUND');
  }

  registration.status = newStatus;
  registration.slotNumber = null;
  registration.checkedInAt = null;
  registration.placement = null;
  registration.kills = null;
  registration.points = null;

  if (newStatus === 'CANCELLED') {
    registration.cancelledAt = now;
  }

  await registration.save({ session });

  if (!wasConfirmed) return null;

  const released = await Scrim.findOneAndUpdate(
    {
      _id: scrim._id,
      $expr: {
        $gt: [{ $ifNull: ['$confirmedSlots', 0] }, 0]
      }
    },
    { $inc: { confirmedSlots: -1 } },
    { returnDocument: 'after', session }
  );

  if (!released) {
    throw new Error('COUNTER_UPDATE_FAILED');
  }

  if (
    TERMINAL_STATUSES.includes(scrim.status) ||
    now >= scrim.startsAt
  ) {
    return null;
  }

  const next = await ScrimRegistration.findOne({
    scrim: scrim._id,
    status: 'WAITLISTED'
  })
    .sort({ createdAt: 1, _id: 1 })
    .session(session);

  if (!next) return null;

  const claimed = await Scrim.findOneAndUpdate(
    {
      _id: scrim._id,
      $expr: {
        $lt: [
          { $ifNull: ['$confirmedSlots', 0] },
          '$maxSlots'
        ]
      },
      status: { $nin: TERMINAL_STATUSES }
    },
    { $inc: { confirmedSlots: 1 } },
    { returnDocument: 'after', session }
  );

  if (!claimed) return null;

  const slot = await findFreeSlot(
    session,
    scrim._id,
    claimed.maxSlots
  );

  if (!slot) {
    throw new Error('SLOT_ALLOCATION_FAILED');
  }

  next.status = 'CONFIRMED';
  next.slotNumber = slot;

  await next.save({ session });

  return next;
}

function sendMapped(
  res,
  error,
  errors,
  fallbackMessage,
  label
) {
  if (errors[error.message]) {
    const [statusCode, message] = errors[error.message];

    return res.status(statusCode).json({
      success: false,
      message
    });
  }

  console.error(label, error);

  return res.status(500).json({
    success: false,
    message: fallbackMessage
  });
}


// @desc Register for a scrim
// @route POST /api/scrims/:id/register
// @access Private
const registerForScrim = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { id } = req.params;
    const { playerIds = [], squadId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scrim ID.'
      });
    }

    if (!Array.isArray(playerIds)) {
      return res.status(400).json({
        success: false,
        message: 'Player IDs must be provided as an array.'
      });
    }

    const userId = req.user._id;
    const now = new Date();

    let result;

    await session.withTransaction(async () => {
      const scrim = await Scrim.findById(id).session(session);

      if (!scrim) {
        throw new Error('SCRIM_NOT_FOUND');
      }

      if (
        ['CANCELLED', 'COMPLETED', 'IN_PROGRESS'].includes(
          scrim.status
        )
      ) {
        throw new Error('SCRIM_NOT_AVAILABLE');
      }

      if (now < scrim.registrationOpensAt) {
        throw new Error('REGISTRATION_NOT_OPEN');
      }

      if (now >= scrim.registrationClosesAt) {
        throw new Error('REGISTRATION_CLOSED');
      }

      const expectedCount = {
        SOLO: 1,
        DUO: 2,
        SQUAD: 4
      }[scrim.mode];

      if (!expectedCount) {
        throw new Error('INVALID_SCRIM_MODE');
      }

      let finalPlayerIds = [];
      let selectedSquad = null;

      // SOLO registration
      if (scrim.mode === 'SOLO') {
        if (squadId || playerIds.length > 0) {
          throw new Error('INVALID_SOLO_DATA');
        }

        finalPlayerIds = [userId];
      }

      // DUO registration
      if (scrim.mode === 'DUO') {
        if (squadId || playerIds.length !== 2) {
          throw new Error('INVALID_DUO_DATA');
        }

        if (
          !playerIds.every((playerId) =>
            mongoose.Types.ObjectId.isValid(playerId)
          )
        ) {
          throw new Error('INVALID_PLAYER_ID');
        }

        finalPlayerIds = playerIds.map(
          (playerId) => new mongoose.Types.ObjectId(playerId)
        );

        if (
          !finalPlayerIds.some((playerId) =>
            playerId.equals(userId)
          )
        ) {
          throw new Error('REGISTERING_USER_MUST_BE_PLAYER');
        }
      }

      // SQUAD registration
      if (scrim.mode === 'SQUAD') {
        if (!squadId || playerIds.length > 0) {
          throw new Error('INVALID_SQUAD_DATA');
        }

        if (!mongoose.Types.ObjectId.isValid(squadId)) {
          throw new Error('INVALID_SQUAD_ID');
        }

        selectedSquad = await Squad.findById(squadId)
          .session(session);

        if (!selectedSquad) {
          throw new Error('SQUAD_NOT_FOUND');
        }

        if (!selectedSquad.owner.equals(userId)) {
          throw new Error('ONLY_SQUAD_OWNER_CAN_REGISTER');
        }

        if (selectedSquad.game !== scrim.game) {
          throw new Error('SQUAD_GAME_MISMATCH');
        }

        if (
          !selectedSquad.members ||
          selectedSquad.members.length !== 4
        ) {
          throw new Error('SQUAD_MUST_HAVE_FOUR_MEMBERS');
        }

        if (
          !selectedSquad.members.some((memberId) =>
            memberId.equals(userId)
          )
        ) {
          throw new Error('SQUAD_OWNER_NOT_MEMBER');
        }

        finalPlayerIds = selectedSquad.members;
      }

      if (finalPlayerIds.length !== expectedCount) {
        throw new Error('INVALID_PLAYER_COUNT');
      }

      const uniquePlayerIds = new Set(
        finalPlayerIds.map((playerId) => playerId.toString())
      );

      if (uniquePlayerIds.size !== finalPlayerIds.length) {
        throw new Error('DUPLICATE_PLAYERS');
      }

      // The host runs the lobby and enters results, so they can't play in
      // it too (that would let one account farm leaderboard points).
      if (uniquePlayerIds.has(String(scrim.createdBy))) {
        throw new Error('HOST_CANNOT_PLAY');
      }

      // Every player must have a profile for the scrim game.
      const profiles = await PlayerProfile.find({
        user: { $in: finalPlayerIds },
        'games.game': scrim.game
      })
        .select('user')
        .session(session);

      const eligibleUserIds = new Set(
        profiles.map((profile) => profile.user.toString())
      );

      const allPlayersEligible = finalPlayerIds.every(
        (playerId) => eligibleUserIds.has(playerId.toString())
      );

      if (!allPlayersEligible) {
        throw new Error('PLAYER_GAME_PROFILE_MISSING');
      }

      // Serialize registration attempts for this scrim.
      const sequenceUpdate = await Scrim.findOneAndUpdate(
        {
          _id: scrim._id,
          registrationOpensAt: { $lte: now },
          registrationClosesAt: { $gt: now },
          status: {
            $nin: ['CANCELLED', 'COMPLETED', 'IN_PROGRESS']
          }
        },
        {
          $inc: { registrationSequence: 1 }
        },
        {
          returnDocument: 'after',
          session
        }
      );

      if (!sequenceUpdate) {
        throw new Error('REGISTRATION_CLOSED');
      }

      // Prevent players from entering twice in the same scrim.
      // A rejection bars the person who sent it, not a teammate they listed.
      const existingRegistration = await ScrimRegistration.findOne({
        scrim: scrim._id,
        $or: [
          {
            status: { $in: ['PENDING', 'CONFIRMED', 'WAITLISTED'] },
            players: { $in: finalPlayerIds }
          },
          { status: 'REJECTED', registeredBy: userId }
        ]
      }).session(session);

      if (existingRegistration) {
        throw new Error('PLAYER_ALREADY_REGISTERED');
      }

      // The user who submits the registration is the default leader.
      const registration = await ScrimRegistration.create(
        [
          {
            scrim: scrim._id,
            registeredBy: userId,
            teamLeader: userId,
            entryType: scrim.mode,
            squad: selectedSquad ? selectedSquad._id : null,
            players: finalPlayerIds,
            status: 'PENDING',
            slotNumber: null
          }
        ],
        { session }
      );

      result = registration[0];
    });

    events.fireAndForget(events.scrimRequestReceived(result, req.user.username));

    return res.status(201).json({
      success: true,
      message:
        'Request sent. You will be confirmed once the scrim creator accepts.',
      registration: result
    });

  } catch (error) {
    console.error('Register For Scrim Error:', error);

    const errors = {
      SCRIM_NOT_FOUND: [404, 'Scrim not found.'],
      SCRIM_NOT_AVAILABLE: [400, 'This scrim is no longer available.'],
      REGISTRATION_NOT_OPEN: [400, 'Registration has not opened yet.'],
      REGISTRATION_CLOSED: [400, 'Registration is closed.'],
      INVALID_SCRIM_MODE: [400, 'Invalid scrim mode.'],
      INVALID_SOLO_DATA: [
        400,
        'Solo registration does not require player IDs or a squad ID.'
      ],
      INVALID_DUO_DATA: [
        400,
        'Duo registration requires exactly two player IDs and no squad ID.'
      ],
      INVALID_SQUAD_DATA: [
        400,
        'Squad registration requires a squad ID and no player IDs.'
      ],
      INVALID_PLAYER_ID: [400, 'One or more player IDs are invalid.'],
      INVALID_SQUAD_ID: [400, 'Invalid squad ID.'],
      SQUAD_NOT_FOUND: [404, 'Squad not found.'],
      ONLY_SQUAD_OWNER_CAN_REGISTER: [
        403,
        'Only the squad owner can register this squad.'
      ],
      SQUAD_GAME_MISMATCH: [
        400,
        'Squad game does not match the scrim game.'
      ],
      SQUAD_MUST_HAVE_FOUR_MEMBERS: [
        400,
        'Squad must have exactly four members.'
      ],
      SQUAD_OWNER_NOT_MEMBER: [
        400,
        'Squad owner must be a squad member.'
      ],
      REGISTERING_USER_MUST_BE_PLAYER: [
        400,
        'You must be one of the registered players.'
      ],
      INVALID_PLAYER_COUNT: [
        400,
        'Invalid number of players for this scrim mode.'
      ],
      DUPLICATE_PLAYERS: [
        400,
        'Duplicate players are not allowed.'
      ],
      PLAYER_GAME_PROFILE_MISSING: [
        400,
        'Every player must have a profile for this game.'
      ],
      HOST_CANNOT_PLAY: [
        400,
        'The scrim host cannot play in their own scrim.'
      ],
      PLAYER_ALREADY_REGISTERED: [
        409,
        'One or more players are already registered for this scrim or were rejected by the host.'
      ],
      SLOT_ALLOCATION_FAILED: [
        500,
        'Unable to allocate a registration slot.'
      ]
    };

    if (errors[error.message]) {
      const [statusCode, message] = errors[error.message];

      return res.status(statusCode).json({
        success: false,
        message
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Server error while registering for scrim.'
    });

  } finally {
    await session.endSession();
  }
};


// @desc Cancel a scrim registration
// @route DELETE /api/scrims/:id/registrations/:registrationId
// @access Private
const cancelRegistration = async (req, res) => {
  const { id, registrationId } = req.params;
  const userId = req.user._id;

  if (
    !mongoose.Types.ObjectId.isValid(id) ||
    !mongoose.Types.ObjectId.isValid(registrationId)
  ) {
    return res.status(400).json({
      success: false,
      message: 'Invalid scrim or registration ID.'
    });
  }

  const session = await mongoose.startSession();

  try {
    let result;

    await session.withTransaction(async () => {
      const registration = await ScrimRegistration.findOne({
        _id: registrationId,
        scrim: id
      }).session(session);

      if (!registration) {
        throw new Error('REGISTRATION_NOT_FOUND');
      }

      const scrim = await Scrim.findById(id).session(session);

      if (!scrim) {
        throw new Error('SCRIM_NOT_FOUND');
      }

      const isHost = scrim.createdBy.equals(userId);
      const isLeader =
        registration.registeredBy.equals(userId) ||
        Boolean(registration.teamLeader?.equals(userId));
      const isPlayer = registration.players.some((player) =>
        player.equals(userId)
      );

      // Squad entries: only whoever registered, the team leader or the host.
      // Other squad players (who may have left the squad) can't pull the team.
      const allowed =
        isHost ||
        isLeader ||
        (isPlayer && registration.entryType !== 'SQUAD');

      if (!allowed) {
        throw new Error(isPlayer ? 'ONLY_LEADER_CAN_CANCEL' : 'NOT_REGISTRATION_OWNER');
      }

      // Once the scrim has started the entry is part of its results.
      if (
        TERMINAL_STATUSES.includes(scrim.status) ||
        new Date() >= scrim.startsAt
      ) {
        throw new Error('SCRIM_ALREADY_STARTED');
      }

      if (
        ['CANCELLED', 'REJECTED'].includes(registration.status)
      ) {
        throw new Error('REGISTRATION_ALREADY_CANCELLED');
      }

      const promotedRegistration = await releaseRegistration({
        session,
        scrim,
        registration,
        newStatus: 'CANCELLED'
      });

      result = {
        cancelledRegistration: registration,
        promotedRegistration
      };
    });

    return res.status(200).json({
      success: true,
      message: 'Registration cancelled successfully.',
      result
    });

  } catch (error) {
    return sendMapped(
      res,
      error,
      {
        REGISTRATION_NOT_FOUND: [404, 'Registration not found.'],
        NOT_REGISTRATION_OWNER: [
          403,
          'You cannot cancel another team registration.'
        ],
        ONLY_LEADER_CAN_CANCEL: [
          403,
          'Only the team leader can cancel this squad entry.'
        ],
        SCRIM_ALREADY_STARTED: [
          400,
          'This scrim has already started, so entries can no longer be cancelled.'
        ],
        REGISTRATION_ALREADY_CANCELLED: [
          400,
          'This registration is already cancelled.'
        ],
        SCRIM_NOT_FOUND: [404, 'Scrim not found.'],
        COUNTER_UPDATE_FAILED: [
          500,
          'Unable to update scrim capacity.'
        ],
        SLOT_ALLOCATION_FAILED: [
          500,
          'Unable to allocate a registration slot.'
        ]
      },
      'Server error while cancelling registration.',
      'Cancel Scrim Registration Error:'
    );
  } finally {
    await session.endSession();
  }
};


// @desc Get registrations of a scrim
// @route GET /api/scrims/:id/registrations
// @access Private
const getScrimRegistrations = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scrim ID.'
      });
    }

    const scrim = await Scrim.findById(id)
      .select('createdBy')
      .lean();

    if (!scrim) {
      return res.status(404).json({
        success: false,
        message: 'Scrim not found.'
      });
    }

    const isHost =
      scrim.createdBy.toString() === req.user._id.toString();

    const filter = {
      scrim: id,
      status: {
        $in: ['PENDING', 'CONFIRMED', 'WAITLISTED']
      }
    };

    if (!isHost) {
      filter.status = {
        $in: [
          'PENDING',
          'CONFIRMED',
          'WAITLISTED',
          'REJECTED'
        ]
      };

      filter.players = req.user._id;
    }

    const registrations = await ScrimRegistration.find(filter)
      .populate('players', 'username avatar')
      .populate('squad', 'squadName logo')
      .populate('registeredBy', 'username avatar')
      .populate('teamLeader', 'username avatar')
      .sort({
        status: 1,
        slotNumber: 1,
        createdAt: 1
      })
      .lean();

    return res.status(200).json({
      success: true,
      isHost,
      count: registrations.length,
      registrations
    });

  } catch (error) {
    console.error('Get Scrim Registrations Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error while fetching registrations.'
    });
  }
};


// @desc Host manages registration: accept, check in, undo check in or reject
// @route PATCH /api/scrims/:id/registrations/:registrationId
// @access Private - Creator only
const reviewRegistration = async (req, res) => {
  const { id, registrationId } = req.params;
  const { action } = req.body;

  if (
    !mongoose.Types.ObjectId.isValid(id) ||
    !mongoose.Types.ObjectId.isValid(registrationId)
  ) {
    return res.status(400).json({
      success: false,
      message: 'Invalid scrim or registration ID.'
    });
  }

  if (
    !['ACCEPT', 'CHECK_IN', 'UNDO_CHECK_IN', 'REJECT'].includes(action)
  ) {
    return res.status(400).json({
      success: false,
      message:
        'Action must be ACCEPT, CHECK_IN, UNDO_CHECK_IN or REJECT.'
    });
  }

  const session = await mongoose.startSession();

  try {
    let result;

    await session.withTransaction(async () => {
      const scrim = await Scrim.findById(id).session(session);

      if (!scrim) {
        throw new Error('SCRIM_NOT_FOUND');
      }

      if (!scrim.createdBy.equals(req.user._id)) {
        throw new Error('NOT_CREATOR');
      }

      const registration = await ScrimRegistration.findOne({
        _id: registrationId,
        scrim: id
      }).session(session);

      if (!registration) {
        throw new Error('REGISTRATION_NOT_FOUND');
      }

      if (
        !['PENDING', 'CONFIRMED', 'WAITLISTED'].includes(
          registration.status
        )
      ) {
        throw new Error('REGISTRATION_NOT_ACTIVE');
      }

      if (action === 'ACCEPT') {
        if (registration.status === 'CONFIRMED') {
          throw new Error('ALREADY_CONFIRMED');
        }

        if (
          TERMINAL_STATUSES.includes(scrim.status) ||
          new Date() >= scrim.startsAt
        ) {
          throw new Error('SCRIM_NOT_AVAILABLE');
        }

        await Scrim.findOneAndUpdate(
          { _id: scrim._id },
          { $inc: { registrationSequence: 1 } },
          { session }
        );

        const claimed = await Scrim.findOneAndUpdate(
          {
            _id: scrim._id,
            $expr: {
              $lt: [
                { $ifNull: ['$confirmedSlots', 0] },
                '$maxSlots'
              ]
            }
          },
          { $inc: { confirmedSlots: 1 } },
          { returnDocument: 'after', session }
        );

        if (!claimed) {
          throw new Error('SCRIM_FULL');
        }

        const slot = await findFreeSlot(
          session,
          scrim._id,
          claimed.maxSlots
        );

        if (!slot) {
          throw new Error('SLOT_ALLOCATION_FAILED');
        }

        registration.status = 'CONFIRMED';
        registration.slotNumber = slot;

        await registration.save({ session });

        result = {
          registration,
          promotedRegistration: null
        };

        return;
      }

      if (action === 'REJECT') {
        // Rejecting after the start would quietly drop a team's results.
        if (
          TERMINAL_STATUSES.includes(scrim.status) ||
          new Date() >= scrim.startsAt
        ) {
          throw new Error('SCRIM_ALREADY_STARTED');
        }

        const promotedRegistration = await releaseRegistration({
          session,
          scrim,
          registration,
          newStatus: 'REJECTED'
        });

        result = {
          registration,
          promotedRegistration
        };

        return;
      }

      if (registration.status !== 'CONFIRMED') {
        throw new Error('ONLY_CONFIRMED_CHECK_IN');
      }

      registration.checkedInAt =
        action === 'CHECK_IN' ? new Date() : null;

      await registration.save({ session });

      result = {
        registration,
        promotedRegistration: null
      };
    });

    if (action === 'ACCEPT' || action === 'REJECT') {
      events.fireAndForget(events.registrationReviewed(
        id,
        result.registration,
        action,
        result.promotedRegistration
      ));
    }

    return res.status(200).json({
      success: true,
      message:
        action === 'ACCEPT'
          ? 'Registration accepted.'
          : action === 'REJECT'
            ? 'Registration rejected.'
            : action === 'CHECK_IN'
              ? 'Team checked in.'
              : 'Check-in removed.',
      result
    });

  } catch (error) {
    return sendMapped(
      res,
      error,
      {
        SCRIM_NOT_FOUND: [404, 'Scrim not found.'],
        NOT_CREATOR: [
          403,
          'Only the scrim creator can manage registrations.'
        ],
        REGISTRATION_NOT_FOUND: [404, 'Registration not found.'],
        REGISTRATION_NOT_ACTIVE: [
          400,
          'This registration is no longer active.'
        ],
        ONLY_CONFIRMED_CHECK_IN: [
          400,
          'Only confirmed registrations can be checked in.'
        ],
        ALREADY_CONFIRMED: [
          400,
          'This registration is already confirmed.'
        ],
        SCRIM_ALREADY_STARTED: [
          400,
          'This scrim has already started, so teams can no longer be rejected.'
        ],
        SCRIM_FULL: [
          400,
          'All slots are full. Reject or remove a team before accepting another.'
        ],
        SCRIM_NOT_AVAILABLE: [
          400,
          'This scrim is no longer available.'
        ],
        COUNTER_UPDATE_FAILED: [
          500,
          'Unable to update scrim capacity.'
        ],
        SLOT_ALLOCATION_FAILED: [
          500,
          'Unable to allocate a registration slot.'
        ]
      },
      'Server error while updating registration.',
      'Review Scrim Registration Error:'
    );
  } finally {
    await session.endSession();
  }
};


// @desc Host manually assigns or changes a confirmed team's slot
// @route PATCH /api/scrims/:id/registrations/:registrationId/slot
// @access Private - Creator only
const assignRegistrationSlot = async (req, res) => {
  const { id, registrationId } = req.params;
  const slotNumber = Number(req.body.slotNumber);

  if (
    !mongoose.Types.ObjectId.isValid(id) ||
    !mongoose.Types.ObjectId.isValid(registrationId)
  ) {
    return res.status(400).json({
      success: false,
      message: 'Invalid scrim or registration ID.'
    });
  }

  if (!Number.isInteger(slotNumber) || slotNumber < 1) {
    return res.status(400).json({
      success: false,
      message: 'Slot number must be a positive whole number.'
    });
  }

  const session = await mongoose.startSession();

  try {
    let updatedRegistration;

    await session.withTransaction(async () => {
      const scrim = await Scrim.findById(id).session(session);

      if (!scrim) {
        throw new Error('SCRIM_NOT_FOUND');
      }

      if (!scrim.createdBy.equals(req.user._id)) {
        throw new Error('NOT_CREATOR');
      }

      if (
        TERMINAL_STATUSES.includes(scrim.status) ||
        new Date() >= scrim.startsAt
      ) {
        throw new Error('SCRIM_NOT_AVAILABLE');
      }

      if (slotNumber > scrim.maxSlots) {
        throw new Error('SLOT_OUT_OF_RANGE');
      }

      // Serialize slot changes against other slot/registration operations.
      const sequenceUpdate = await Scrim.findOneAndUpdate(
        { _id: scrim._id },
        { $inc: { registrationSequence: 1 } },
        { returnDocument: 'after', session }
      );

      if (!sequenceUpdate) {
        throw new Error('SCRIM_NOT_FOUND');
      }

      const registration = await ScrimRegistration.findOne({
        _id: registrationId,
        scrim: id
      }).session(session);

      if (!registration) {
        throw new Error('REGISTRATION_NOT_FOUND');
      }

      if (registration.status !== 'CONFIRMED') {
        throw new Error('REGISTRATION_NOT_CONFIRMED');
      }

      const occupied = await ScrimRegistration.findOne({
        scrim: id,
        status: 'CONFIRMED',
        slotNumber,
        _id: { $ne: registration._id }
      }).session(session);

      if (occupied) {
        throw new Error('SLOT_ALREADY_TAKEN');
      }

      registration.slotNumber = slotNumber;
      await registration.save({ session });

      updatedRegistration = registration;
    });

    return res.status(200).json({
      success: true,
      message: 'Slot number updated successfully.',
      registration: updatedRegistration
    });

  } catch (error) {
    return sendMapped(
      res,
      error,
      {
        SCRIM_NOT_FOUND: [404, 'Scrim not found.'],
        NOT_CREATOR: [
          403,
          'Only the scrim creator can assign slots.'
        ],
        SCRIM_NOT_AVAILABLE: [
          400,
          'Slots cannot be changed after the scrim starts or closes.'
        ],
        SLOT_OUT_OF_RANGE: [
          400,
          'Slot number exceeds this scrim capacity.'
        ],
        REGISTRATION_NOT_FOUND: [
          404,
          'Registration not found.'
        ],
        REGISTRATION_NOT_CONFIRMED: [
          400,
          'Only confirmed registrations can receive a slot.'
        ],
        SLOT_ALREADY_TAKEN: [
          409,
          'That slot is already assigned to another team.'
        ]
      },
      'Server error while assigning slot.',
      'Assign Registration Slot Error:'
    );
  } finally {
    await session.endSession();
  }
};


// @desc Get registrations of the logged-in player and hosted scrim pending requests
// @route GET /api/scrims/my/registrations
// @access Private
const getMyRegistrations = async (req, res) => {
  try {
    const userId = req.user._id;

    const registrations = await ScrimRegistration.find({
      players: userId,
      status: {
        $in: ['PENDING', 'CONFIRMED', 'WAITLISTED', 'REJECTED']
      }
    })
      .populate({
        path: 'scrim',
        populate: {
          path: 'createdBy',
          select: 'username'
        }
      })
      .populate('squad', 'squadName logo')
      .populate('teamLeader', 'username avatar')
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    const visible = registrations
      .filter((registration) => registration.scrim)
      .map((registration) => ({
        ...registration,
        scrim: withComputedStatus(registration.scrim)
      }));

    const hostedScrims = await Scrim.find({
      createdBy: userId,
      status: { $nin: TERMINAL_STATUSES },
      startsAt: { $gt: new Date() }
    })
      .select('_id title scrimNumber')
      .lean();

    let hostPending = [];

    if (hostedScrims.length) {
      const counts = await ScrimRegistration.aggregate([
        {
          $match: {
            scrim: {
              $in: hostedScrims.map((scrim) => scrim._id)
            },
            status: 'PENDING'
          }
        },
        {
          $group: {
            _id: '$scrim',
            count: { $sum: 1 }
          }
        }
      ]);

      const byScrim = new Map(
        counts.map((item) => [
          item._id.toString(),
          item.count
        ])
      );

      hostPending = hostedScrims
        .filter((scrim) => byScrim.has(scrim._id.toString()))
        .map((scrim) => ({
          scrimId: scrim._id,
          title: scrim.title,
          scrimNumber: scrim.scrimNumber,
          count: byScrim.get(scrim._id.toString())
        }));
    }

    return res.status(200).json({
      success: true,
      registrations: visible,
      hostPending
    });

  } catch (error) {
    console.error('Get My Registrations Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error while fetching your registrations.'
    });
  }
};


module.exports = {
  registerForScrim,
  cancelRegistration,
  getScrimRegistrations,
  reviewRegistration,
  getMyRegistrations,
  assignRegistrationSlot
};
