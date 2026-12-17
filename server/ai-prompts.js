/**
 * AI PROMPT TEMPLATES FOR TRAVELSWIPE
 * ====================================
 * Ready-to-use prompts for Claude API or OpenAI API integration.
 * Replace the placeholder function calls with actual API calls.
 *
 * To use with Claude API:
 *   npm install @anthropic-ai/sdk
 *   Set ANTHROPIC_API_KEY in your .env file
 *
 * To use with OpenAI API:
 *   npm install openai
 *   Set OPENAI_API_KEY in your .env file
 */

// ============================================================
// PROMPT 1: PERSONALIZED PLACE RECOMMENDATIONS
// ============================================================
// Use this when the user finishes swiping to suggest similar places

function getRecommendationPrompt(likedPlaces, city) {
  return `You are a travel expert for ${city.name}, ${city.country}.

The user liked these places:
${likedPlaces.map(p => `- ${p.name} (${p.category}, tags: ${p.tags.join(', ')})`).join('\n')}

Based on their preferences, suggest 5 more places in ${city.name} they would love.

For each place, provide:
1. Name
2. Category (museum/landmark/gallery/shopping/experience)
3. Why they'd like it (1 sentence based on their taste)
4. Estimated visit duration in minutes
5. Price level (0=free, 1=budget, 2=moderate)

Respond in JSON format:
{
  "recommendations": [
    {
      "name": "Place Name",
      "category": "category",
      "reason": "Because you loved...",
      "duration": 90,
      "priceLevel": 1
    }
  ]
}`
}


// ============================================================
// PROMPT 2: OPTIMIZED ROUTE PLANNING
// ============================================================
// Use this to get a smarter route with AI reasoning

function getRoutePlanningPrompt(likedPlaces, filters) {
  return `You are a travel route optimizer. Plan the most efficient and enjoyable route.

Places to visit:
${likedPlaces.map(p => `- ${p.name} (${p.duration}min, opens ${p.openHours}, best time: ${p.bestTime}, lat: ${p.lat}, lng: ${p.lng})`).join('\n')}

Constraints:
- Start time: ${filters.startTime}
- Maximum trip duration: ${filters.maxHours} hours
- Include 15-minute travel buffer between places
- Prioritize visiting places at their "best time" when possible
- Minimize total walking distance

Return an optimized schedule in JSON:
{
  "schedule": [
    {
      "name": "Place Name",
      "arriveAt": "09:00",
      "departAt": "10:30",
      "reason": "Starting here because it's best in the morning and closest to starting point"
    }
  ],
  "tips": ["Tip 1", "Tip 2"],
  "totalWalkingKm": 3.5
}`
}


// ============================================================
// PROMPT 3: TRAVEL TIPS & LOCAL INSIGHTS
// ============================================================
// Use this to generate personalized tips after route generation

function getTravelTipsPrompt(city, route, filters) {
  const placeNames = route.map(p => p.name).join(', ')
  return `You are a friendly local guide for ${city.name}.

The traveler is visiting these places: ${placeNames}
Their trip starts at ${filters.startTime} and lasts ${filters.maxHours} hours.

Give them 5 practical, insider tips including:
1. The best time to avoid crowds at the busiest place on their list
2. A hidden local restaurant or street food near their route
3. A money-saving tip specific to their places
4. A photo spot recommendation along their route
5. A cultural etiquette tip for ${city.name}

Keep each tip to 1-2 sentences. Be specific, not generic.

Respond in JSON:
{
  "tips": [
    {
      "icon": "emoji",
      "title": "Short title",
      "text": "The tip details..."
    }
  ]
}`
}


// ============================================================
// PROMPT 4: SMART DESCRIPTION GENERATOR
// ============================================================
// Use this to generate engaging swipe card descriptions

function getPlaceDescriptionPrompt(place) {
  return `Write a compelling 1-sentence description for a travel swipe card.

Place: ${place.name}
City: ${place.cityId}
Category: ${place.category}
Tags: ${place.tags.join(', ')}

Rules:
- Maximum 120 characters
- Make it sound exciting and swipeable
- Use vivid, sensory language
- Don't start with "A" or "The"

Return just the description string, nothing else.`
}


// ============================================================
// PROMPT 5: BUDGET ESTIMATOR
// ============================================================

function getBudgetEstimatePrompt(route, city) {
  return `Estimate the total budget for this trip in ${city.name}.

Places visiting:
${route.map(p => `- ${p.name} (price level: ${p.priceLevel}/2)`).join('\n')}

Provide estimates in local currency AND USD for:
1. Total entrance fees
2. Estimated food budget (lunch + snacks)
3. Local transport costs
4. Total estimated budget

Respond in JSON:
{
  "currency": "TRY",
  "entranceFees": { "local": 500, "usd": 18 },
  "food": { "local": 300, "usd": 11 },
  "transport": { "local": 100, "usd": 4 },
  "total": { "local": 900, "usd": 33 },
  "tips": "Budget tip here"
}`
}


// ============================================================
// EXAMPLE: How to call Claude API with these prompts
// ============================================================

/*
const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic();

async function getAIRecommendations(likedPlaces, city) {
  const message = await client.messages.create({
    model: 'claude-sonnet-4-6-20250514',
    max_tokens: 1024,
    messages: [
      {
        role: 'user',
        content: getRecommendationPrompt(likedPlaces, city),
      },
    ],
  });

  return JSON.parse(message.content[0].text);
}
*/


module.exports = {
  getRecommendationPrompt,
  getRoutePlanningPrompt,
  getTravelTipsPrompt,
  getPlaceDescriptionPrompt,
  getBudgetEstimatePrompt,
}
