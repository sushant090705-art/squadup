function notFound(req, res, next) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
}

function errorHandler(error, req, res, next) {
  // Malformed JSON body
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON in request body.'
    });
  }

  if (error.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      message: 'Request body is too large.'
    });
  }

  // File upload errors (too large, too many files, wrong field name)
  if (error.name === 'MulterError') {
    const messages = {
      LIMIT_FILE_SIZE: 'Image is too large.',
      LIMIT_FILE_COUNT: 'Too many images selected.',
      LIMIT_UNEXPECTED_FILE: 'Too many images, or an unexpected upload field.'
    };

    return res.status(400).json({
      success: false,
      message: messages[error.code] || 'Image upload failed.'
    });
  }

  // Mongoose: bad input should be a 400/409 the player can read, not a 500.
  if (error.name === 'ValidationError') {
    const first = Object.values(error.errors || {})[0];
    return res.status(400).json({ success: false, message: first?.message || 'Some details are invalid.' });
  }
  if (error.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'Invalid value in request.' });
  }
  if (error.code === 11000) {
    return res.status(409).json({ success: false, message: 'This already exists.' });
  }

  const status = error.statusCode || error.status || 500;

  if (status >= 500) {
    console.error(error);
  }

  res.status(status).json({
    success: false,
    message: status >= 500 ? 'Internal server error.' : error.message
  });
}

module.exports = { notFound, errorHandler };