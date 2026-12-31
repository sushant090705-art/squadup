const mongoose = require('mongoose');

const User = require('../models/User');
const Squad = require('../models/Squad');
const {
  uploadBuffer,
  deleteImage,
  cloudinaryRootFolder
} = require('../config/cloudinary');

function requireFile(req, res) {
  if (!req.file || !req.file.buffer) {
    res.status(400).json({
      success: false,
      message: 'Select an image to upload.'
    });
    return false;
  }

  return true;
}

function uploadErrorResponse(res, error, label) {
  if (error.code === 'CLOUDINARY_NOT_CONFIGURED') {
    return res.status(503).json({
      success: false,
      message: 'Image uploads are not configured on the server yet.'
    });
  }

  console.error(`${label} Error:`, error);

  return res.status(500).json({
    success: false,
    message: 'Image upload failed. Please try again.'
  });
}

// @desc Upload or replace the logged-in user's profile photo
// @route POST /api/uploads/avatar
// @access Private
exports.uploadAvatar = async (req, res) => {
  if (!requireFile(req, res)) return undefined;

  try {
    const result = await uploadBuffer(req.file.buffer, {
      folder: `${cloudinaryRootFolder()}/avatars`,
      // One image per user: re-uploading overwrites the old one.
      public_id: `user_${req.user._id}`,
      overwrite: true,
      invalidate: true,
      transformation: [
        { width: 400, height: 400, crop: 'fill', gravity: 'auto' },
        { quality: 'auto', fetch_format: 'auto' }
      ]
    });

    const user = await User.findById(req.user._id);
    const previousPublicId = user.avatar?.publicId;

    user.avatar = {
      url: result.secure_url,
      publicId: result.public_id
    };
    await user.save();

    if (previousPublicId && previousPublicId !== result.public_id) {
      deleteImage(previousPublicId);
    }

    return res.status(200).json({
      success: true,
      message: 'Profile photo updated.',
      avatarUrl: user.avatar.url
    });
  } catch (error) {
    return uploadErrorResponse(res, error, 'Upload Avatar');
  }
};

// @desc Remove the logged-in user's profile photo
// @route DELETE /api/uploads/avatar
// @access Private
exports.removeAvatar = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    const publicId = user.avatar?.publicId;

    user.avatar = { url: null, publicId: null };
    await user.save();

    if (publicId) deleteImage(publicId);

    return res.status(200).json({
      success: true,
      message: 'Profile photo removed.',
      avatarUrl: null
    });
  } catch (error) {
    return next(error);
  }
};

async function findOwnedSquad(req, res) {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({ success: false, message: 'Invalid squad ID.' });
    return null;
  }

  const squad = await Squad.findById(id);

  if (!squad) {
    res.status(404).json({ success: false, message: 'Squad not found.' });
    return null;
  }

  if (!squad.owner.equals(req.user._id)) {
    res.status(403).json({
      success: false,
      message: 'Only the squad owner can change the squad logo.'
    });
    return null;
  }

  return squad;
}

// @desc Upload or replace a squad logo
// @route POST /api/uploads/squads/:id/logo
// @access Private - squad owner only
exports.uploadSquadLogo = async (req, res) => {
  try {
    const squad = await findOwnedSquad(req, res);
    if (!squad) return undefined;
    if (!requireFile(req, res)) return undefined;

    const result = await uploadBuffer(req.file.buffer, {
      folder: `${cloudinaryRootFolder()}/squad-logos`,
      public_id: `squad_${squad._id}`,
      overwrite: true,
      invalidate: true,
      transformation: [
        { width: 400, height: 400, crop: 'fill', gravity: 'auto' },
        { quality: 'auto', fetch_format: 'auto' }
      ]
    });

    const previousPublicId = squad.logo?.publicId;

    squad.logo = {
      url: result.secure_url,
      publicId: result.public_id
    };
    await squad.save();

    if (previousPublicId && previousPublicId !== result.public_id) {
      deleteImage(previousPublicId);
    }

    return res.status(200).json({
      success: true,
      message: 'Squad logo updated.',
      logo: squad.logo
    });
  } catch (error) {
    return uploadErrorResponse(res, error, 'Upload Squad Logo');
  }
};

// @desc Remove a squad logo
// @route DELETE /api/uploads/squads/:id/logo
// @access Private - squad owner only
exports.removeSquadLogo = async (req, res, next) => {
  try {
    const squad = await findOwnedSquad(req, res);
    if (!squad) return undefined;

    const publicId = squad.logo?.publicId;

    squad.logo = { url: null, publicId: null };
    await squad.save();

    if (publicId) deleteImage(publicId);

    return res.status(200).json({
      success: true,
      message: 'Squad logo removed.',
      logo: squad.logo
    });
  } catch (error) {
    return next(error);
  }
};
