const multer = require('multer');

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp'
]);

function imageFileFilter(req, file, callback) {
  if (!ALLOWED_TYPES.has(file.mimetype)) {
    const error = new Error('Only JPG, PNG or WEBP images are allowed.');
    error.statusCode = 400;
    return callback(error);
  }

  return callback(null, true);
}

function createImageUpload({ maxFileSizeMb, maxFiles }) {
  return multer({
    storage: multer.memoryStorage(),
    fileFilter: imageFileFilter,
    limits: {
      fileSize: maxFileSizeMb * 1024 * 1024,
      files: maxFiles
    }
  });
}

// Profile photos and squad logos: one image, up to 5 MB.
const singleImage = createImageUpload({ maxFileSizeMb: 5, maxFiles: 1 }).single('image');

// Match result screenshots: up to 10 images, 10 MB each.
const MAX_RESULT_SCREENSHOTS = 10;
const resultScreenshots = createImageUpload({
  maxFileSizeMb: 10,
  maxFiles: MAX_RESULT_SCREENSHOTS
}).array('screenshots', MAX_RESULT_SCREENSHOTS);

// TDM/WOW lobby result screenshots: up to 3 per upload, 10 MB each.
const MAX_PLAY_SCREENSHOTS_PER_UPLOAD = 3;
const playResultScreenshots = createImageUpload({
  maxFileSizeMb: 10,
  maxFiles: MAX_PLAY_SCREENSHOTS_PER_UPLOAD
}).array('screenshots', MAX_PLAY_SCREENSHOTS_PER_UPLOAD);

module.exports = {
  singleImage,
  resultScreenshots,
  MAX_RESULT_SCREENSHOTS,
  playResultScreenshots,
  MAX_PLAY_SCREENSHOTS_PER_UPLOAD
};
