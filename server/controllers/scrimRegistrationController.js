
const mongoose = require('mongoose');

const Scrim = require('../models/Scrim');
const ScrimRegistration = require('../models/ScrimRegistration');
const PlayerProfile = require('../models/PlayerProfile');
const Squad = require('../models/Squad');

// @desc    Register for a scrim
// @route   POST /api/scrims/:id/register
// @access  Private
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
        ['CANCELLED', 'COMPLETED', 'IN_PROGRESS'].includes(scrim.status)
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

        if (!playerIds.every(playerId =>
          mongoose.Types.ObjectId.isValid(playerId)
        )) {
          throw new Error('INVALID_PLAYER_ID');
        }

        finalPlayerIds = playerIds.map(
          playerId => new mongoose.Types.ObjectId(playerId)
        );

        if (!finalPlayerIds.some(
          playerId => playerId.equals(userId)
        )) {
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

        if (!selectedSquad.members.some(
          memberId => memberId.equals(userId)
        )) {
          throw new Error('SQUAD_OWNER_NOT_MEMBER');
        }

        finalPlayerIds = selectedSquad.members;
      }

      if (finalPlayerIds.length !== expectedCount) {
        throw new Error('INVALID_PLAYER_COUNT');
      }

      const uniquePlayerIds = new Set(
        finalPlayerIds.map(playerId => playerId.toString())
      );

      if (uniquePlayerIds.size !== finalPlayerIds.length) {
        throw new Error('DUPLICATE_PLAYERS');
      }

      // Every player must have a profile for the scrim game.
      const profiles = await PlayerProfile.find({
        user: { $in: finalPlayerIds },
        'games.game': scrim.game
      })
        .select('user')
        .session(session);

      const eligibleUserIds = new Set(
        profiles.map(profile => profile.user.toString())
      );

      const allPlayersEligible = finalPlayerIds.every(
        playerId => eligibleUserIds.has(playerId.toString())
      );

      if (!allPlayersEligible) {
        throw new Error('PLAYER_GAME_PROFILE_MISSING');
      }

      /*
       * Serialize registration attempts for this scrim.
       * Transactions competing on this document will conflict
       * and retry, allowing duplicate checks to run again.
       */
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
          new: true,
          session
        }
      );

      if (!sequenceUpdate) {
        throw new Error('REGISTRATION_CLOSED');
      }

      // Prevent players from entering twice in the same scrim.
      const existingRegistration = await ScrimRegistration.findOne({
        scrim: scrim._id,
        status: { $in: ['CONFIRMED', 'WAITLISTED'] },
        players: { $in: finalPlayerIds }
      }).session(session);

      if (existingRegistration) {
        throw new Error('PLAYER_ALREADY_REGISTERED');
      }

      // Atomically claim a slot if capacity is available.
      // $ifNull supports scrims created before confirmedSlots existed.
      const claimedScrim = await Scrim.findOneAndUpdate(
        {
          _id: scrim._id,
          $expr: {
            $lt: [
              { $ifNull: ['$confirmedSlots', 0] },
              '$maxSlots'
            ]
          },
          registrationOpensAt: { $lte: now },
          registrationClosesAt: { $gt: now },
          status: {
            $nin: ['CANCELLED', 'COMPLETED', 'IN_PROGRESS']
          }
        },
        {
          $inc: { confirmedSlots: 1 }
        },
        {
          new: true,
          session
        }
      );

      let registrationStatus = 'WAITLISTED';
      let slotNumber = null;

      if (claimedScrim) {
        registrationStatus = 'CONFIRMED';

        const occupiedSlots = await ScrimRegistration.find({
          scrim: scrim._id,
          status: 'CONFIRMED'
        })
          .select('slotNumber')
          .session(session);

        const usedSlots = new Set(
          occupiedSlots
            .map(item => item.slotNumber)
            .filter(Number.isInteger)
        );

        for (let slot = 1; slot <= claimedScrim.maxSlots; slot++) {
          if (!usedSlots.has(slot)) {
            slotNumber = slot;
            break;
          }
        }

        if (!slotNumber) {
          throw new Error('SLOT_ALLOCATION_FAILED');
        }
      }

      const registration = await ScrimRegistration.create(
        [{
          scrim: scrim._id,
          registeredBy: userId,
          entryType: scrim.mode,
          squad: selectedSquad ? selectedSquad._id : null,
          players: finalPlayerIds,
          status: registrationStatus,
          slotNumber
        }],
        { session }
      );

      result = registration[0];
    });

    return res.status(201).json({
      success: true,
      message:
        result.status === 'CONFIRMED'
          ? 'Scrim registration confirmed successfully.'
          : 'Scrim is full. You have been added to the waitlist.',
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
      INVALID_SOLO_DATA: [400, 'Solo registration does not require player IDs or a squad ID.'],
      INVALID_DUO_DATA: [400, 'Duo registration requires exactly two player IDs and no squad ID.'],
      INVALID_SQUAD_DATA: [400, 'Squad registration requires a squad ID and no player IDs.'],
      INVALID_PLAYER_ID: [400, 'One or more player IDs are invalid.'],
      INVALID_SQUAD_ID: [400, 'Invalid squad ID.'],
      SQUAD_NOT_FOUND: [404, 'Squad not found.'],
      ONLY_SQUAD_OWNER_CAN_REGISTER: [403, 'Only the squad owner can register this squad.'],
      SQUAD_GAME_MISMATCH: [400, 'Squad game does not match the scrim game.'],
      SQUAD_MUST_HAVE_FOUR_MEMBERS: [400, 'Squad must have exactly four members.'],
      SQUAD_OWNER_NOT_MEMBER: [400, 'Squad owner must be a squad member.'],
      REGISTERING_USER_MUST_BE_PLAYER: [400, 'You must be one of the registered players.'],
      INVALID_PLAYER_COUNT: [400, 'Invalid number of players for this scrim mode.'],
      DUPLICATE_PLAYERS: [400, 'Duplicate players are not allowed.'],
      PLAYER_GAME_PROFILE_MISSING: [400, 'Every player must have a profile for this game.'],
      PLAYER_ALREADY_REGISTERED: [409, 'One or more players are already registered for this scrim.'],
      SLOT_ALLOCATION_FAILED: [500, 'Unable to allocate a registration slot.']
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


// @desc    Cancel a scrim registration
// @route   DELETE /api/scrims/:id/registrations/:registrationId
// @access  Private
const cancelRegistration = async (req, res) => {
  const session = await mongoose.startSession();

  try {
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

    let result;

    await session.withTransaction(async () => {
      const registration = await ScrimRegistration.findOne({
        _id: registrationId,
        scrim: id
      }).session(session);

      if (!registration) {
        throw new Error('REGISTRATION_NOT_FOUND');
      }

      if (!registration.registeredBy.equals(userId)) {
        throw new Error('NOT_REGISTRATION_OWNER');
      }

      if (
        registration.status === 'CANCELLED' ||
        registration.status === 'REJECTED'
      ) {
        throw new Error('REGISTRATION_ALREADY_CANCELLED');
      }

      const scrim = await Scrim.findById(id).session(session);

      if (!scrim) {
        throw new Error('SCRIM_NOT_FOUND');
      }

      const now = new Date();
      const wasConfirmed = registration.status === 'CONFIRMED';

      // Serialize cancellation against registrations and other cancellations.
      const sequenceUpdate = await Scrim.findOneAndUpdate(
        { _id: id },
        {
          $inc: { registrationSequence: 1 }
        },
        {
          new: true,
          session
        }
      );

      if (!sequenceUpdate) {
        throw new Error('SCRIM_NOT_FOUND');
      }

      registration.status = 'CANCELLED';
      registration.slotNumber = null;
      registration.cancelledAt = now;

      await registration.save({ session });

      let promotedRegistration = null;

      if (wasConfirmed) {
        // Release one confirmed slot.
        const updatedScrim = await Scrim.findOneAndUpdate(
          {
            _id: id,
            $expr: {
              $gt: [
                { $ifNull: ['$confirmedSlots', 0] },
                0
              ]
            }
          },
          {
            $inc: { confirmedSlots: -1 }
          },
          {
            new: true,
            session
          }
        );

        if (!updatedScrim) {
          throw new Error('COUNTER_UPDATE_FAILED');
        }

        // Only promote while the scrim is still eligible for registration.
        const canPromote =
          !['CANCELLED', 'COMPLETED', 'IN_PROGRESS'].includes(scrim.status) &&
          now < scrim.registrationClosesAt;

        if (canPromote) {
          const nextRegistration = await ScrimRegistration.findOne({
            scrim: id,
            status: 'WAITLISTED'
          })
            .sort({ createdAt: 1, _id: 1 })
            .session(session);

          if (nextRegistration) {
            const promotedScrim = await Scrim.findOneAndUpdate(
              {
                _id: id,
                $expr: {
                  $lt: [
                    { $ifNull: ['$confirmedSlots', 0] },
                    '$maxSlots'
                  ]
                },
                registrationClosesAt: { $gt: now },
                status: {
                  $nin: ['CANCELLED', 'COMPLETED', 'IN_PROGRESS']
                }
              },
              {
                $inc: { confirmedSlots: 1 }
              },
              {
                new: true,
                session
              }
            );

            if (promotedScrim) {
              const occupiedSlots = await ScrimRegistration.find({
                scrim: id,
                status: 'CONFIRMED'
              })
                .select('slotNumber')
                .session(session);

              const usedSlots = new Set(
                occupiedSlots
                  .map(item => item.slotNumber)
                  .filter(Number.isInteger)
              );

              let availableSlot = null;

              for (let slot = 1; slot <= promotedScrim.maxSlots; slot++) {
                if (!usedSlots.has(slot)) {
                  availableSlot = slot;
                  break;
                }
              }

              if (!availableSlot) {
                throw new Error('SLOT_ALLOCATION_FAILED');
              }

              nextRegistration.status = 'CONFIRMED';
              nextRegistration.slotNumber = availableSlot;

              await nextRegistration.save({ session });

              // Return the exact registration that was promoted.
              promotedRegistration = nextRegistration;
            }
          }
        }
      }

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
    console.error('Cancel Scrim Registration Error:', error);

    const errors = {
      REGISTRATION_NOT_FOUND: [404, 'Registration not found.'],
      NOT_REGISTRATION_OWNER: [403, 'You cannot cancel another user registration.'],
      REGISTRATION_ALREADY_CANCELLED: [400, 'This registration is already cancelled.'],
      SCRIM_NOT_FOUND: [404, 'Scrim not found.'],
      COUNTER_UPDATE_FAILED: [500, 'Unable to update scrim capacity.'],
      SLOT_ALLOCATION_FAILED: [500, 'Unable to allocate a registration slot.']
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
      message: 'Server error while cancelling registration.'
    });

  } finally {
    await session.endSession();
  }
};


module.exports = {
  registerForScrim,
  cancelRegistration
};
