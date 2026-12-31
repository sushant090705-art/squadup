
const mongoose = require('mongoose');

const Scrim = require('../models/Scrim');
const ScrimRegistration = require('../models/ScrimRegistration');
const events = require('../utils/notificationEvents');

const {
  encryptRoomValue,
  decryptRoomValue
} = require('../utils/roomCredentialsCrypto');

const CREDENTIAL_RELEASE_MINUTES = 15;

const isValidObjectId = (id) =>
  mongoose.Types.ObjectId.isValid(id);

function getCredentialsReleaseAt(startsAt) {
  return new Date(
    new Date(startsAt).getTime() -
    CREDENTIAL_RELEASE_MINUTES * 60 * 1000
  );
}

// @desc Host publishes encrypted custom-room credentials.
// @route PUT /api/scrims/:id/room-credentials
// @access Private - Scrim creator only
const setRoomCredentials = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scrim ID.'
      });
    }

    const roomId =
      typeof req.body?.roomId === 'string'
        ? req.body.roomId.trim()
        : '';

    const roomPassword =
      typeof req.body?.roomPassword === 'string'
        ? req.body.roomPassword.trim()
        : '';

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

    if (['CANCELLED', 'COMPLETED'].includes(scrim.status)) {
      return res.status(400).json({
        success: false,
        message: 'Cannot update credentials for a cancelled or completed scrim.'
      });
    }

    // Encrypt credentials before storing them.
    scrim.roomIdEncrypted = encryptRoomValue(roomId);
    scrim.roomPasswordEncrypted = encryptRoomValue(roomPassword);
    scrim.roomCredentialsUpdatedAt = new Date();

    await scrim.save();

    events.fireAndForget(events.roomCredentialsShared(scrim));

    const releaseAt = getCredentialsReleaseAt(scrim.startsAt);

    return res.status(200).json({
      success: true,
      message: 'Room credentials saved securely. Confirmed team leaders can view them 15 minutes before the scrim starts.',
      credentialsReleaseAt: releaseAt
    });
  } catch (error) {
    console.error('Set Room Credentials Error:', error);

    if (
      String(error.message || '').includes(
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

// @desc Get custom-room credentials.
// @route GET /api/scrims/:id/room-credentials
// @access Private - Host or confirmed registration leader only
const getRoomCredentials = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scrim ID.'
      });
    }

    // Explicitly select encrypted values only in this protected endpoint.
    const scrim = await Scrim.findById(id)
      .select('+roomIdEncrypted +roomPasswordEncrypted');

    if (!scrim) {
      return res.status(404).json({
        success: false,
        message: 'Scrim not found.'
      });
    }

    const isHost = scrim.createdBy.equals(req.user._id);

    let registration = null;

    if (!isHost) {
      // Only the designated leader of a confirmed registration can retrieve
      // credentials. Other squad members are not allowed.
      registration = await ScrimRegistration.findOne({
        scrim: scrim._id,
        status: 'CONFIRMED',
        teamLeader: req.user._id
      }).select('_id teamLeader entryType');

      if (!registration) {
        return res.status(403).json({
          success: false,
          message: 'Only the host or the leader of a confirmed registration can view room credentials.'
        });
      }
    }

    if (['CANCELLED', 'COMPLETED'].includes(scrim.status)) {
      return res.status(400).json({
        success: false,
        message: 'Room credentials are unavailable for this scrim.'
      });
    }

    if (
      !scrim.roomIdEncrypted ||
      !scrim.roomPasswordEncrypted
    ) {
      return res.status(404).json({
        success: false,
        message: 'The host has not published room credentials yet.'
      });
    }

    const releaseAt = getCredentialsReleaseAt(scrim.startsAt);
    const now = new Date();

    // Host can verify credentials anytime. Players can retrieve them only
    // when the 15-minute release window begins.
    if (!isHost && now < releaseAt) {
      return res.status(403).json({
        success: false,
        message: 'Room ID and password will be available 15 minutes before the scrim starts.',
        credentialsReleaseAt: releaseAt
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
      credentialsReleaseAt: releaseAt,
      updatedAt: scrim.roomCredentialsUpdatedAt,
      access: isHost ? 'HOST' : 'TEAM_LEADER'
    });
  } catch (error) {
    console.error('Get Room Credentials Error:', error);

    if (
      String(error.message || '').includes(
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
