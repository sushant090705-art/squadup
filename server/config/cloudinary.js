const { v2: cloudinary } = require('cloudinary');

// Cloudinary reads CLOUDINARY_URL automatically. The three separate
// variables are supported too, because that is what the Cloudinary
// dashboard shows first.
let configured = false;

function ensureConfigured() {
  if (configured) return true;

  const hasUrl = Boolean(process.env.CLOUDINARY_URL);
  const hasParts = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  );

  if (!hasUrl && !hasParts) return false;

  if (hasParts) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true
    });
  } else {
    cloudinary.config({ secure: true });
  }

  configured = true;
  return true;
}

function isCloudinaryConfigured() {
  return ensureConfigured();
}

function cloudinaryRootFolder() {
  return (process.env.CLOUDINARY_FOLDER || 'squadup').replace(/\/+$/, '');
}

// Upload an in-memory file buffer (from multer) to Cloudinary.
function uploadBuffer(buffer, options = {}) {
  if (!ensureConfigured()) {
    const error = new Error('Image uploads are not configured on the server.');
    error.statusCode = 503;
    error.code = 'CLOUDINARY_NOT_CONFIGURED';
    return Promise.reject(error);
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { resource_type: 'image', ...options },
      (error, result) => {
        if (error) return reject(error);
        return resolve(result);
      }
    );

    stream.end(buffer);
  });
}

async function deleteImage(publicId) {
  if (!publicId || !ensureConfigured()) return;

  try {
    await cloudinary.uploader.destroy(publicId, {
      resource_type: 'image',
      invalidate: true
    });
  } catch (error) {
    // Deleting an old image must never break the user's request.
    console.error('Cloudinary delete failed:', error.message);
  }
}

// A resized JPEG version of an uploaded image, used for AI reading.
function resizedImageUrl(publicId, width = 1600) {
  ensureConfigured();

  return cloudinary.url(publicId, {
    secure: true,
    transformation: [
      { width, crop: 'limit' },
      { quality: 'auto:good', fetch_format: 'jpg' }
    ]
  });
}

module.exports = {
  cloudinary,
  isCloudinaryConfigured,
  cloudinaryRootFolder,
  uploadBuffer,
  deleteImage,
  resizedImageUrl
};
