// Google Gemini Image Generation pricing table & actual usage cost calculator.
// Rates are USD per 1,000,000 tokens based on Google Gemini Developer API Standard Paid Tier
// (https://ai.google.dev/gemini-api/docs/pricing).
// Can be overridden via environment variables if Google updates pricing.

const DEFAULT_PRICING_TABLE = {
  'gemini-3.1-flash-image-preview': {
    inputPerMillion: 0.50,
    textOutputPerMillion: 3.00,
    imageOutputPerMillion: 60.00,
    source: 'Google Gemini API Standard Paid Tier (ai.google.dev/gemini-api/docs/pricing)',
    updatedAt: '2026-04',
  },
  'gemini-3.1-flash-image': {
    inputPerMillion: 0.50,
    textOutputPerMillion: 3.00,
    imageOutputPerMillion: 60.00,
    source: 'Google Gemini API Standard Paid Tier (ai.google.dev/gemini-api/docs/pricing)',
    updatedAt: '2026-04',
  },
  'gemini-2.5-flash-image': {
    inputPerMillion: 0.30,
    textOutputPerMillion: 2.50,
    imageOutputPerMillion: 30.00,
    source: 'Google Gemini API Standard Paid Tier (ai.google.dev/gemini-api/docs/pricing)',
    updatedAt: '2026-04',
  },
};

function parseOptionalRate(envName, fallback) {
  const raw = process.env[envName];
  if (raw === undefined || raw === '') return fallback;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

function getModelPricing(model) {
  const base =
    DEFAULT_PRICING_TABLE[model] ||
    DEFAULT_PRICING_TABLE['gemini-3.1-flash-image-preview'];

  return {
    inputPerMillion: parseOptionalRate('GEMINI_PRICE_INPUT_PER_1M', base.inputPerMillion),
    textOutputPerMillion: parseOptionalRate('GEMINI_PRICE_TEXT_OUTPUT_PER_1M', base.textOutputPerMillion),
    imageOutputPerMillion: parseOptionalRate('GEMINI_PRICE_IMAGE_OUTPUT_PER_1M', base.imageOutputPerMillion),
    source: base.source,
    updatedAt: base.updatedAt,
  };
}

function roundUsd(value) {
  return Math.round(value * 1_000_000) / 1_000_000;
}

/**
 * Extracts modality-level token counts from Google's actual usageMetadata
 * and calculates exact USD cost using the current pricing table.
 *
 * @param {string} model
 * @param {object|null|undefined} usageMetadata - Raw response.usageMetadata from @google/genai
 * @returns {object}
 */
function calculateCostFromUsage(model, usageMetadata) {
  const rates = getModelPricing(model);

  if (!usageMetadata || typeof usageMetadata !== 'object') {
    return {
      currency: 'USD',
      model,
      pricingSource: rates.source,
      pricingUpdatedAt: rates.updatedAt,
      ratesPerMillion: {
        input: rates.inputPerMillion,
        textOutput: rates.textOutputPerMillion,
        imageOutput: rates.imageOutputPerMillion,
      },
      tokens: {
        input: 0,
        textOutput: 0,
        thoughts: 0,
        imageOutput: 0,
        total: 0,
      },
      breakdownUsd: {
        input: 0,
        textOutput: 0,
        imageOutput: 0,
        total: 0,
      },
      totalCostUsd: 0,
      hasExactUsage: false,
    };
  }

  const inputTokens = Number(usageMetadata.promptTokenCount || 0);
  const thoughtsTokens = Number(usageMetadata.thoughtsTokenCount || 0);
  const candidatesTotal = Number(usageMetadata.candidatesTokenCount || 0);
  const totalTokens = Number(
    usageMetadata.totalTokenCount || inputTokens + candidatesTotal + thoughtsTokens
  );

  // Separate image output tokens vs text output tokens from candidatesTokensDetails when available
  let imageOutputTokens = 0;
  let textOutputTokens = 0;
  const candidateDetails = Array.isArray(usageMetadata.candidatesTokensDetails)
    ? usageMetadata.candidatesTokensDetails
    : [];

  if (candidateDetails.length > 0) {
    for (const detail of candidateDetails) {
      const modality = String(detail?.modality || '').toUpperCase();
      const count = Number(detail?.tokenCount || 0);
      if (modality === 'IMAGE') {
        imageOutputTokens += count;
      } else {
        textOutputTokens += count;
      }
    }
    // Any unattributed candidate tokens (if API reported higher candidatesTokenCount)
    const accounted = imageOutputTokens + textOutputTokens;
    if (candidatesTotal > accounted) {
      textOutputTokens += candidatesTotal - accounted;
    }
  } else {
    // If modality breakdown is absent on an image generation response, attribute candidate tokens to image output
    imageOutputTokens = candidatesTotal;
  }

  const billableTextOutputTokens = textOutputTokens + thoughtsTokens;

  const inputCost = (inputTokens / 1_000_000) * rates.inputPerMillion;
  const textOutputCost = (billableTextOutputTokens / 1_000_000) * rates.textOutputPerMillion;
  const imageOutputCost = (imageOutputTokens / 1_000_000) * rates.imageOutputPerMillion;
  const totalCost = inputCost + textOutputCost + imageOutputCost;

  return {
    currency: 'USD',
    model,
    pricingSource: rates.source,
    pricingUpdatedAt: rates.updatedAt,
    ratesPerMillion: {
      input: rates.inputPerMillion,
      textOutput: rates.textOutputPerMillion,
      imageOutput: rates.imageOutputPerMillion,
    },
    tokens: {
      input: inputTokens,
      textOutput: textOutputTokens,
      thoughts: thoughtsTokens,
      imageOutput: imageOutputTokens,
      total: totalTokens,
    },
    breakdownUsd: {
      input: roundUsd(inputCost),
      textOutput: roundUsd(textOutputCost),
      imageOutput: roundUsd(imageOutputCost),
      total: roundUsd(totalCost),
    },
    totalCostUsd: roundUsd(totalCost),
    hasExactUsage: true,
  };
}

module.exports = {
  DEFAULT_PRICING_TABLE,
  getModelPricing,
  calculateCostFromUsage,
};
