// OpenAI client + unified structured-output wrapper.
// Every AI module in this project goes through chatJSON() so responses
// are guaranteed to match a JSON schema (no parsing failures).

require('dotenv').config();
const OpenAI = require('openai');

const hasKey = !!process.env.OPENAI_API_KEY;

if (!hasKey) {
  console.warn('[AI] OPENAI_API_KEY missing — AI endpoints will return 503');
}

const openai = hasKey
  ? new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      timeout: 15_000,
      maxRetries: 2,
    })
  : null;

/**
 * Structured-output chat completion.
 * Uses OpenAI "Structured Outputs" so the response is guaranteed
 * to conform to the provided JSON schema.
 *
 * @param {object} params
 * @param {string} params.system      - System prompt
 * @param {string} params.user        - User message
 * @param {object} params.schema      - JSON schema ({ name, strict, schema })
 * @param {string} [params.model]     - Default gpt-4o-mini
 * @param {number} [params.temperature] - Default 0.5
 * @returns {Promise<{ data: object, usage: object }>}
 */
async function chatJSON({
  system,
  user,
  schema,
  model = 'gpt-4o-mini',
  temperature = 0.5,
}) {
  if (!openai) throw new Error('AI_NOT_CONFIGURED');

  const res = await openai.chat.completions.create({
    model,
    temperature,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    response_format: {
      type: 'json_schema',
      json_schema: schema,
    },
  });

  const text = res.choices[0].message.content;
  return { data: JSON.parse(text), usage: res.usage };
}

module.exports = { openai, chatJSON, hasKey };
