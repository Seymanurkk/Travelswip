// Google Gemini client + unified structured-output wrapper.
// Every AI module in this project goes through chatJSON() so responses
// are guaranteed to match a JSON schema (no parsing failures).

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { GoogleGenerativeAI } = require('@google/generative-ai');

const hasKey = !!process.env.GEMINI_API_KEY;

if (!hasKey) {
  console.warn('[AI] GEMINI_API_KEY missing — AI endpoints will return 503');
}

const genAI = hasKey
  ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY)
  : null;

/**
 * Structured-output chat completion via Gemini.
 * Uses Gemini's `responseMimeType: application/json` + `responseSchema`
 * so the response is guaranteed to conform to the provided JSON schema.
 *
 * @param {object} params
 * @param {string} params.system      - System prompt (becomes systemInstruction)
 * @param {string} params.user        - User message
 * @param {object} params.schema      - Gemini-style JSON schema (plain, no wrapper)
 * @param {string} [params.model]     - Default gemini-2.5-flash
 * @param {number} [params.temperature] - Default 0.5
 * @returns {Promise<{ data: object, usage: object|null }>}
 */
async function chatJSON({
  system,
  user,
  schema,
  model = 'gemini-2.5-flash',
  temperature = 0.5,
}) {
  if (!genAI) throw new Error('AI_NOT_CONFIGURED');

  const generativeModel = genAI.getGenerativeModel({
    model,
    systemInstruction: system,
    generationConfig: {
      temperature,
      responseMimeType: 'application/json',
      responseSchema: schema,
    },
  });

  const result = await generativeModel.generateContent(user);
  const text = result.response.text();
  const data = JSON.parse(text);

  const meta = result.response.usageMetadata;
  const usage = meta
    ? {
        prompt_tokens: meta.promptTokenCount,
        completion_tokens: meta.candidatesTokenCount,
        total_tokens: meta.totalTokenCount,
      }
    : null;

  return { data, usage };
}

/**
 * Batch-embed a list of texts using Gemini's text-embedding-004 model.
 * Returns an array of number[] vectors (768 dimensions each).
 */
async function embedBatch(texts, { model = 'gemini-embedding-001' } = {}) {
  if (!genAI) throw new Error('AI_NOT_CONFIGURED');
  const embedModel = genAI.getGenerativeModel({ model });

  const result = await embedModel.batchEmbedContents({
    requests: texts.map(text => ({
      content: { parts: [{ text }], role: 'user' },
    })),
  });

  return result.embeddings.map(e => e.values);
}

module.exports = { genAI, chatJSON, embedBatch, hasKey };
