// Picks which AI reads the result screenshots.
//
// RESULT_AI_PROVIDER=gemini | claude   (optional)
// If it is not set: Gemini when GEMINI_API_KEY is present, else Claude.
// With no working key at all, the reader reports AI_NOT_CONFIGURED and
// the browser falls back to basic OCR.

const { readWithClaude } = require('./claudeResultReader');
const { readWithGemini } = require('./geminiResultReader');

function resultProvider() {
  const chosen = String(process.env.RESULT_AI_PROVIDER || '').trim().toLowerCase();

  if (chosen === 'gemini' || chosen === 'claude') return chosen;
  if (process.env.GEMINI_API_KEY) return 'gemini';
  return 'claude';
}

// images: [{ url } | { buffer, mediaType }]
function readResultScreenshots(input) {
  return resultProvider() === 'gemini'
    ? readWithGemini(input)
    : readWithClaude(input);
}

module.exports = {
  readResultScreenshots,
  resultProvider
};
