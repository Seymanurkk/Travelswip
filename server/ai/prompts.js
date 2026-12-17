// System prompts and JSON schemas for AI endpoints.
// Schemas follow Gemini's responseSchema format (OpenAPI 3.0 subset).
// More schemas (recommend, day-plan, adjust) will be added in later stages.

// ═══════════════════════════════════════════════════════
// PERSONALITY SYNTHESIS
// ═══════════════════════════════════════════════════════

const PERSONALITY_SYSTEM = `You are a travel personality analyst for TravelSwipe — a Turkish travel-planning app.
You receive behavioral features from a user's swipe session and return a nuanced personality profile as JSON.

Rules:
- Users rarely fit one box perfectly. Capture nuance in secondary_traits and quirks.
- Ground every claim in the features provided. Never invent data.
- "pacing" should reflect avgDurationLiked and sampleSize: many short visits → packed, few long visits → relaxed.
- "route_hints" must be actionable: exact numbers the route planner can consume.
- Write in Turkish for user-facing fields (badge, tagline, quirks). Keep technical fields in English.
- If sampleSize < 5, set confidence ≤ 0.4 and mention "daha fazla kaydırma gerekiyor" in quirks.
- "badge" should be short, catchy, and include an emoji (e.g. "🏛️ Tarih Avcısı", "🌊 Deniz Sever").
- "tagline" should feel personal and warm, one sentence, second person ("sen").
- "prefer_categories" / "avoid_categories" should use the exact category strings seen in categoryLikeRate.
- "prefer_tags" should pull from topLikedTags.`;

// Gemini responseSchema (OpenAPI 3.0 subset).
// Note: Gemini does NOT support additionalProperties, $ref, oneOf, anyOf.
// enum is supported for strings; min/max for numbers; minItems/maxItems for arrays.
const PERSONALITY_SCHEMA = {
  type: 'object',
  required: [
    'primary_type',
    'confidence',
    'badge',
    'tagline',
    'secondary_traits',
    'pacing',
    'energy_profile',
    'quirks',
    'route_hints',
  ],
  properties: {
    primary_type: {
      type: 'string',
      enum: [
        'culture_focused',
        'explorer',
        'relaxed',
        'foodie',
        'adventurer',
        'social',
        'photographer',
        'history_buff',
      ],
    },
    confidence: {
      type: 'number',
      description: 'How confident you are in this classification (0 to 1).',
    },
    badge: {
      type: 'string',
      description: 'Short Turkish label with emoji, e.g. "🏛️ Tarih Avcısı".',
    },
    tagline: {
      type: 'string',
      description: 'One-sentence Turkish description shown to the user (second person).',
    },
    secondary_traits: {
      type: 'array',
      maxItems: 4,
      items: { type: 'string' },
      description: 'Extra nuances that do not fit into primary_type.',
    },
    pacing: {
      type: 'string',
      enum: ['packed', 'balanced', 'relaxed'],
    },
    energy_profile: {
      type: 'string',
      enum: ['morning_bird', 'afternoon', 'night_owl', 'flexible'],
    },
    quirks: {
      type: 'array',
      maxItems: 3,
      items: { type: 'string' },
      description: 'Short Turkish observations from the data.',
    },
    route_hints: {
      type: 'object',
      required: [
        'max_stops_per_day',
        'break_every_minutes',
        'prefer_categories',
        'avoid_categories',
        'prefer_tags',
      ],
      properties: {
        max_stops_per_day: { type: 'integer' },
        break_every_minutes: { type: 'integer' },
        prefer_categories: { type: 'array', items: { type: 'string' } },
        avoid_categories: { type: 'array', items: { type: 'string' } },
        prefer_tags: { type: 'array', items: { type: 'string' } },
      },
    },
  },
};

module.exports = {
  PERSONALITY_SYSTEM,
  PERSONALITY_SCHEMA,
};
