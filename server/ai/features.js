// Behavioral feature extraction — pure functions, no LLM, no I/O.
// Runs in <5ms. Produces the compact feature vector we send to the LLM
// for personality synthesis. Keeps LLM prompts small and cheap.

function tally(arr) {
  const out = {};
  for (const x of arr) out[x] = (out[x] || 0) + 1;
  return out;
}

function topN(obj, n) {
  return Object.entries(obj)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([name, count]) => ({ name, count }));
}

function avg(nums) {
  const xs = nums.filter(n => typeof n === 'number' && !Number.isNaN(n));
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}

/**
 * Extract behavioral features from one swipe session.
 *
 * @param {object} params
 * @param {Array}  params.likedPlaces   - Full place objects the user liked
 * @param {Array}  params.skippedPlaces - Full place objects the user skipped
 * @param {Array}  params.swipeEvents   - [{ placeId, action, decisionMs }]
 * @returns {object} feature vector ready to send to the LLM
 */
function extractBehaviorFeatures({
  likedPlaces = [],
  skippedPlaces = [],
  swipeEvents = [],
} = {}) {
  const all = [...likedPlaces, ...skippedPlaces];
  const total = all.length || 1;

  // ── Per-category like rate ─────────────────────────────
  // e.g. user saw 5 museums, liked 4 → { museum: { rate: 0.8, liked: 4, seen: 5 } }
  const byCategory = {};
  for (const p of all) {
    if (!byCategory[p.category]) byCategory[p.category] = { liked: 0, seen: 0 };
    byCategory[p.category].seen++;
  }
  for (const p of likedPlaces) {
    if (byCategory[p.category]) byCategory[p.category].liked++;
  }
  const categoryLikeRate = Object.fromEntries(
    Object.entries(byCategory).map(([k, v]) => [
      k,
      { rate: +(v.liked / v.seen).toFixed(2), liked: v.liked, seen: v.seen },
    ])
  );

  // ── Tag affinity ───────────────────────────────────────
  const likedTagCounts = tally(likedPlaces.flatMap(p => p.tags || []));
  const skippedTagCounts = tally(skippedPlaces.flatMap(p => p.tags || []));

  // ── Pacing signals ─────────────────────────────────────
  const avgDurationLiked = avg(likedPlaces.map(p => p.duration));
  const avgPriceLevelLiked = avg(likedPlaces.map(p => p.priceLevel));
  const avgRatingLiked = avg(likedPlaces.map(p => p.rating));

  // ── Decision speed — fast swiper = decisive, slow = deliberate ──
  const decisionMsList = swipeEvents
    .map(e => e.decisionMs)
    .filter(n => typeof n === 'number' && n > 0);
  const avgDecisionMs = avg(decisionMsList);
  const decisionStyle =
    avgDecisionMs === 0 ? 'unknown' :
    avgDecisionMs < 2000 ? 'snap' :
    avgDecisionMs < 5000 ? 'considered' :
    'deliberate';

  // ── Time-of-day preferences (from place.bestTime) ──
  const bestTimeDistribution = tally(
    likedPlaces.map(p => p.bestTime).filter(Boolean)
  );

  // ── Museum card affinity (proxy for "culture heavy" user) ──
  const museumCardAffinity = +(
    likedPlaces.filter(p => p.museumCardValid).length /
    (likedPlaces.length || 1)
  ).toFixed(2);

  return {
    sampleSize: total,
    likedCount: likedPlaces.length,
    skippedCount: skippedPlaces.length,
    likeRate: +(likedPlaces.length / total).toFixed(2),
    categoryLikeRate,
    topLikedTags: topN(likedTagCounts, 8),
    topSkippedTags: topN(skippedTagCounts, 5),
    avgDurationLiked: Math.round(avgDurationLiked),
    avgPriceLevelLiked: +avgPriceLevelLiked.toFixed(1),
    avgRatingLiked: +avgRatingLiked.toFixed(2),
    avgDecisionMs: Math.round(avgDecisionMs),
    decisionStyle,
    bestTimeDistribution,
    museumCardAffinity,
  };
}

module.exports = { extractBehaviorFeatures };
