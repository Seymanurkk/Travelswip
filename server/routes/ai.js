// AI routes — Stage 1: /profile only.
// More endpoints (/recommend, /day-plan, /adjust) come in later stages.

const express = require('express');
const router = express.Router();

const { chatJSON, hasKey } = require('../ai/gemini');
const { extractBehaviorFeatures } = require('../ai/features');
const { PERSONALITY_SYSTEM, PERSONALITY_SCHEMA } = require('../ai/prompts');
const places = require('../data/places.json');

// Guard: if GEMINI_API_KEY is missing, return a clean 503 instead of crashing.
router.use((req, res, next) => {
  if (!hasKey) {
    return res.status(503).json({
      error: 'AI_NOT_CONFIGURED',
      hint: 'Set GEMINI_API_KEY in server/.env and restart the server.',
    });
  }
  next();
});

/**
 * POST /api/ai/profile
 *
 * Request body:
 *   {
 *     cityId:      "izmir",
 *     likedIds:    [17, 19, 116],
 *     skippedIds:  [118, 133],
 *     swipeEvents: [{ placeId: 17, action: "like", decisionMs: 3200 }, ...]
 *   }
 *
 * Response:
 *   {
 *     profile:  TravelPersonality,  // LLM-synthesized personality
 *     features: {...},               // Deterministic feature vector (debug-friendly)
 *     usage:    { prompt_tokens, completion_tokens, total_tokens }
 *   }
 */
router.post('/profile', async (req, res) => {
  try {
    const {
      cityId = null,
      likedIds = [],
      skippedIds = [],
      swipeEvents = [],
    } = req.body || {};

    if (!Array.isArray(likedIds) || !Array.isArray(skippedIds)) {
      return res
        .status(400)
        .json({ error: 'likedIds and skippedIds must be arrays' });
    }

    // Hydrate IDs into full place objects
    const liked = likedIds
      .map(id => places.find(p => p.id === id))
      .filter(Boolean);
    const skipped = skippedIds
      .map(id => places.find(p => p.id === id))
      .filter(Boolean);

    if (liked.length + skipped.length === 0) {
      return res
        .status(400)
        .json({ error: 'No valid places found for given IDs' });
    }

    // ── Step 1: deterministic feature extraction (no LLM) ──
    const features = extractBehaviorFeatures({
      likedPlaces: liked,
      skippedPlaces: skipped,
      swipeEvents,
    });

    // ── Step 2: LLM synthesis via structured output ──
    const userMsg = `City: ${cityId || 'unknown'}

Behavioral features from this swipe session:
${JSON.stringify(features, null, 2)}

Return the TravelPersonality JSON.`;

    const { data: profile, usage } = await chatJSON({
      system: PERSONALITY_SYSTEM,
      user: userMsg,
      schema: PERSONALITY_SCHEMA,
      model: 'gemini-2.5-flash',
      temperature: 0.4,
    });

    res.json({ profile, features, usage });
  } catch (e) {
    console.error('[AI/profile]', e);
    res.status(500).json({
      error: 'AI_FAILED',
      message: e.message,
    });
  }
});

module.exports = router;
