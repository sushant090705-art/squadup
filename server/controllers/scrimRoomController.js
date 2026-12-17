
const mongoose = require('mongoose');

const Scrim = require('../models/Scrim');
const ScrimRegistration = require('../models/ScrimRegistration');

const {
  encryptRoomValue,
  decryptRoomValue
} = require('../utils/roomCredentialsCrypto');

const isValidObjectId = (id) =>
  mongoose.Types.ObjectId.isValid(id);

// @desc    Host publishes BGMI custom-room credentials
// @route   PUT /api/scrims/:id/room-credentials
// @access  Private - Scrim creator only
const setRoomCredentials = async (req, res) => {
  try {
    const { id } = req.params;

    const roomId =
      typeof req.body.roomId === 'string'
        ? req.body.roomId.trim()
        : '';

    const roomPassword =
      typeof req.body.roomPassword === 'string'
        ? req.body.roomPassword.trim()
        : '';

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scrim ID.'
      });
    }

    if (
      !roomId ||
      !roomPassword ||
      roomId.length > 40 ||
      roomPassword.length > 80
    ) {
      return res.status(400).json({
        success: false,
        message: 'Enter a valid Room ID and password.'
      });
    }

    const scrim = await Scrim.findById(id);

    if (!scrim) {
      return res.status(404).json({
        success: false,
        message: 'Scrim not found.'
      });
    }

    if (!scrim.createdBy.equals(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Only the scrim host can publish room credentials.'
      });
    }

    if (
      ['CANCELLED', 'COMPLETED'].includes(scrim.status)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Cannot update credentials for this scrim.'
      });
    }

    // Encrypt before storing in MongoDB.
    scrim.roomIdEncrypted = encryptRoomValue(roomId);
    scrim.roomPasswordEncrypted = encryptRoomValue(roomPassword);
    scrim.roomCredentialsUpdatedAt = new Date();

    await scrim.save();

    return res.status(200).json({
      success: true,
      message: 'Room credentials securely published to confirmed team leaders.'
    });

  } catch (error) {
    console.error('Set Room Credentials Error:', error);

    if (
      error.message.includes(
        'ROOM_CREDENTIALS_ENCRYPTION_KEY'
      )
    ) {
      return res.status(500).json({
        success: false,
        message: 'Server encryption key is not configured correctly.'
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to save room credentials.'
    });
  }
};


// @desc    Get BGMI room credentials
// @route   GET /api/scrims/:id/room-credentials
// @access  Private - Host or confirmed team leader
const getRoomCredentials = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scrim ID.'
      });
    }

    const scrim = await Scrim.findById(id)
      .select('+roomIdEncrypted +roomPasswordEncrypted');

    if (!scrim) {
      return res.status(404).json({
        success: false,
        message: 'Scrim not found.'
      });
    }

    const isHost = scrim.createdBy.equals(req.user._id);

    let isTeamLeader = false;

    if (!isHost) {
      const registration = await ScrimRegistration.findOne({
        scrim: id,
        status: 'CONFIRMED',
        teamLeader: req.user._id
      }).select('_id');

      isTeamLeader = Boolean(registration);
    }

    if (!isHost && !isTeamLeader) {
      return res.status(403).json({
        success: false,
        message: 'Only the host or a confirmed team leader can view room credentials.'
      });
    }

    if (
      !scrim.roomIdEncrypted ||
      !scrim.roomPasswordEncrypted
    ) {
      return res.status(404).json({
        success: false,
        message: 'Room credentials have not been published yet.'
      });
    }

    const roomId = decryptRoomValue(scrim.roomIdEncrypted);
    const roomPassword = decryptRoomValue(
      scrim.roomPasswordEncrypted
    );

    return res.status(200).json({
      success: true,
      roomId,
      roomPassword,
      updatedAt: scrim.roomCredentialsUpdatedAt
    });

  } catch (error) {
    console.error('Get Room Credentials Error:', error);

    if (
      error.message.includes(
        'ROOM_CREDENTIALS_ENCRYPTION_KEY'
      )
    ) {
      return res.status(500).json({
        success: false,
        message: 'Server encryption key is not configured correctly.'
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve room credentials.'
    });
  }
};

module.exports = {
  setRoomCredentials,
  getRoomCredentials
};
