const Anthropic = require('@anthropic-ai/sdk');

const {
  RESULT_SCHEMA,
  SYSTEM_PROMPT,
  buildRosterText,
  readerError,
  parseReaderJson
} = require('./resultReaderShared');

// Reads match-result screenshots with Claude vision (paid API).
// Credentials: ANTHROPIC_API_KEY on a server. Locally an
// `ant auth login` profile also works.

const DEFAULT_MODEL = 'claude-opus-5-6';
const MAX_INLINE_IMAGE_BYTES = 5 * 1024 * 1024;

let client = null;

function getClient() {
  if (!client) {
    client = new Anthropic({
      timeout: 3 * 60 * 1000,
      maxRetries: 2
    });
  }

  return client;
}

function claudeModel() {
  return process.env.RESULT_AI_MODEL || DEFAULT_MODEL;
}

// Server-side refusal fallback is available on these model families.
function supportsServerFallback(model) {
  return /^claude-(fable-5|opus-5|sonnet-5-[56])/.test(model);
}

function mapSdkError(error) {
  if (error instanceof Anthropic.CredentialsError ||
      error instanceof Anthropic.AuthenticationError ||
      error instanceof Anthropic.PermissionDeniedError) {
    return readerError(
      'AI_NOT_CONFIGURED',
      'Screenshot reading is not configured on the server (missing or invalid ANTHROPIC_API_KEY).',
      error
    );
  }

  if (error instanceof Anthropic.RateLimitError ||
      error instanceof Anthropic.OverloadedError) {
    return readerError('AI_BUSY', 'The screenshot reader is busy. Try again in a minute.', error);
  }

  if (error instanceof Anthropic.BadRequestError) {
    return readerError('AI_BAD_REQUEST', 'The screenshots could not be read. Try clearer JPG/PNG images.', error);
  }

  if (error instanceof Anthropic.APIError) {
    return readerError('AI_FAILED', 'The screenshot reader failed. Please try again.', error);
  }

  return error;
}

function imageBlock(image) {
  if (image.url) {
    return { type: 'image', source: { type: 'url', url: image.url } };
  }

  if (image.buffer.length > MAX_INLINE_IMAGE_BYTES) {
    throw readerError('AI_BAD_REQUEST', 'A screenshot is larger than 5 MB. Use smaller screenshots.');
  }

  return {
    type: 'image',
    source: {
      type: 'base64',
      media_type: image.mediaType,
      data: image.buffer.toString('base64')
    }
  };
}

// images: [{ url } | { buffer, mediaType }]
async function readWithClaude({ images, roster, game, mode }) {
  const content = [];

  images.forEach((image, index) => {
    content.push({ type: 'text', text: `Screenshot ${index + 1}:` });
    content.push(imageBlock(image));
  });

  content.push({ type: 'text', text: buildRosterText({ roster, game, mode }) });

  const model = claudeModel();
  const request = {
    model,
    max_tokens: 16000,
    system: SYSTEM_PROMPT,
    output_config: {
      effort: 'medium',
      format: { type: 'json_schema', schema: RESULT_SCHEMA }
    },
    messages: [{ role: 'user', content }]
  };

  if (supportsServerFallback(model)) {
    request.betas = ['server-side-fallback-2026-07-01'];
    request.fallbacks = 'default';
  }

  let response;

  // A schema_enforcement_failed reply can succeed when resent once.
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      response = await getClient().beta.messages.create(request);
    } catch (error) {
      throw mapSdkError(error);
    }

    if (response.stop_reason !== 'schema_enforcement_failed') break;
  }

  if (response.stop_reason === 'refusal') {
    throw readerError('AI_REFUSED', 'The screenshot reader declined these images.');
  }

  if (response.stop_reason !== 'end_turn') {
    throw readerError(
      'AI_FAILED',
      `The screenshot reader stopped early (${response.stop_reason}). Try fewer screenshots at once.`
    );
  }

  const textBlock = response.content.find((block) => block.type === 'text');

  return {
    model: response.model,
    ...parseReaderJson(textBlock?.text)
  };
}

module.exports = {
  readWithClaude
};
