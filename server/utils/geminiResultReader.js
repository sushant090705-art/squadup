const { GoogleGenAI, ApiError } = require('@google/genai');

const {
  RESULT_SCHEMA,
  SYSTEM_PROMPT,
  buildRosterText,
  readerError,
  parseReaderJson
} = require('./resultReaderShared');

// Reads match-result screenshots with Google Gemini.
// Free key: https://aistudio.google.com/apikey -> GEMINI_API_KEY.
// Free-tier requests have daily limits, and Google may use free-tier
// content to improve its products.

const DEFAULT_MODEL = 'gemini-3.8-flash';

// Free models tried in order when the previous one is busy (503) or
// its free quota is used up (429). Override with GEMINI_FALLBACK_MODELS.
const DEFAULT_FALLBACK_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
const BUSY_RETRY_DELAYS_MS = [3000];

// One slow attempt moves on to the next model; the whole read stays
// under the server's 5 minute request limit.
const ATTEMPT_TIMEOUT_MS = 100 * 1000;
const TOTAL_BUDGET_MS = 230 * 1000;

// Gemini caps a whole request with inline images at 20 MB.
const MAX_REQUEST_IMAGE_BYTES = 18 * 1024 * 1024;

let client = null;

function getClient() {
  if (!client) {
    client = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { timeout: ATTEMPT_TIMEOUT_MS }
    });
  }

  return client;
}

function geminiModels() {
  const primary = (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim();
  const fallbacks = process.env.GEMINI_FALLBACK_MODELS !== undefined
    ? process.env.GEMINI_FALLBACK_MODELS.split(',')
    : DEFAULT_FALLBACK_MODELS;

  return [...new Set([primary, ...fallbacks].map((model) => model.trim()).filter(Boolean))];
}

function wait(ms) {
  return new Promise((resolve) => { setTimeout(resolve, ms); });
}

function isTimeout(error) {
  return error?.name === 'AbortError' || error?.name === 'TimeoutError';
}

function isBusyOrQuota(error) {
  return isTimeout(error) || (error instanceof ApiError &&
    [429, 500, 502, 503, 504].includes(error.status));
}

// Try each model; retry a busy model once before moving on.
async function generateWithFallback(request) {
  const startedAt = Date.now();
  const outOfTime = () => Date.now() - startedAt > TOTAL_BUDGET_MS - ATTEMPT_TIMEOUT_MS;
  let lastError;

  for (const model of geminiModels()) {
    for (let attempt = 0; attempt <= BUSY_RETRY_DELAYS_MS.length; attempt += 1) {
      if (lastError && outOfTime()) throw lastError;

      try {
        const response = await getClient().models.generateContent({ ...request, model });
        return { response, model };
      } catch (error) {
        lastError = error;
        if (!isBusyOrQuota(error)) throw error;

        // Quota is per model, and a timed-out model is unlikely to be
        // faster straight away: move to the next model.
        if (error.status === 429 || isTimeout(error) ||
            attempt === BUSY_RETRY_DELAYS_MS.length) break;
        await wait(BUSY_RETRY_DELAYS_MS[attempt]);
      }
    }
  }

  throw lastError;
}

// Cloudinary-resized screenshots are small JPEGs; download them so
// they can be sent inline.
async function loadImage(image) {
  if (image.buffer) {
    return { data: image.buffer, mimeType: image.mediaType };
  }

  const response = await fetch(image.url);
  if (!response.ok) {
    throw readerError('AI_FAILED', 'A saved screenshot could not be loaded for reading.');
  }

  return {
    data: Buffer.from(await response.arrayBuffer()),
    mimeType: response.headers.get('content-type') || 'image/jpeg'
  };
}

function mapGeminiError(error) {
  if (isTimeout(error)) {
    return readerError(
      'AI_BUSY',
      'Gemini abhi bahut slow chal raha hai. Thodi der baad try karo, ya table manually bhar do.',
      error
    );
  }

  if (!(error instanceof ApiError)) return error;

  // An invalid key comes back as 400 with API_KEY_INVALID in the message.
  if (error.status === 401 || error.status === 403 ||
      /API_KEY_INVALID|API key not valid/i.test(error.message || '')) {
    return readerError(
      'AI_NOT_CONFIGURED',
      'Screenshot reading is not configured on the server (missing or invalid GEMINI_API_KEY).',
      error
    );
  }

  if (error.status === 429) {
    return readerError(
      'AI_BUSY',
      'Gemini free limit abhi khatam ho gayi hai. Thodi der baad (ya kal) try karo, ya table manually bhar do.',
      error
    );
  }

  if (error.status === 400) {
    return readerError('AI_BAD_REQUEST', 'The screenshots could not be read. Try clearer JPG/PNG images.', error);
  }

  if ([500, 502, 503, 504].includes(error.status)) {
    return readerError('AI_BUSY', 'Gemini is busy right now. Try again in a minute.', error);
  }

  return readerError('AI_FAILED', 'The screenshot reader failed. Please try again.', error);
}

// images: [{ url } | { buffer, mediaType }]
async function readWithGemini({ images, roster, game, mode }) {
  if (!process.env.GEMINI_API_KEY) {
    throw readerError(
      'AI_NOT_CONFIGURED',
      'Screenshot reading is not configured on the server (missing GEMINI_API_KEY).'
    );
  }

  const loaded = await Promise.all(images.map(loadImage));
  const totalBytes = loaded.reduce((sum, image) => sum + image.data.length, 0);

  if (totalBytes > MAX_REQUEST_IMAGE_BYTES) {
    throw readerError(
      'AI_BAD_REQUEST',
      'Screenshots are too large together. Upload fewer or smaller images (or set up Cloudinary, which shrinks them).'
    );
  }

  const parts = [];
  loaded.forEach((image, index) => {
    parts.push({ text: `Screenshot ${index + 1}:` });
    parts.push({
      inlineData: {
        mimeType: image.mimeType,
        data: image.data.toString('base64')
      }
    });
  });
  parts.push({ text: buildRosterText({ roster, game, mode }) });

  let response;
  let usedModel;
  try {
    ({ response, model: usedModel } = await generateWithFallback({
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: 'application/json',
        responseJsonSchema: RESULT_SCHEMA
      }
    }));
  } catch (error) {
    throw mapGeminiError(error);
  }

  if (response.promptFeedback?.blockReason) {
    throw readerError('AI_REFUSED', 'Gemini declined these images.');
  }

  const finishReason = response.candidates?.[0]?.finishReason;

  if (finishReason === 'SAFETY' || finishReason === 'PROHIBITED_CONTENT') {
    throw readerError('AI_REFUSED', 'Gemini declined these images.');
  }

  if (finishReason === 'MAX_TOKENS') {
    throw readerError('AI_FAILED', 'Gemini stopped early. Try fewer screenshots at once.');
  }

  return {
    model: response.modelVersion || usedModel,
    ...parseReaderJson(response.text)
  };
}

module.exports = {
  readWithGemini
};
