// Place embeddings — built once at server startup, cached to disk.
// Uses Google Gemini's text-embedding-004 model (768-dim vectors).
// Enables fast semantic similarity search (used later by /api/ai/recommend).
// For Stage 1 this just warms up in the background; the /profile endpoint
// does not depend on it, so failures here don't break anything.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { embedBatch, hasKey } = require('./gemini');
const places = require('../data/places.json');

const CACHE_FILE = path.join(__dirname, '.embeddings-cache.json');
const EMBED_MODEL = 'gemini-embedding-001';
// Gemini batchEmbedContents allows up to 100 inputs per call.
const BATCH_SIZE = 100;

let placeEmbeddings = null; // { [placeId]: number[] }
let ready = false;

/**
 * Canonical text representation of a place for embedding.
 * Keep it semantic, compact, and stable — changes here invalidate the cache.
 */
function placeToText(p) {
  return [
    p.name,
    `Category: ${p.category}`,
    p.tags?.length ? `Tags: ${p.tags.join(', ')}` : null,
    p.description,
    (p.whyVisit || []).join(' '),
    p.story,
  ]
    .filter(Boolean)
    .join('. ');
}

/**
 * Hash of all place texts + model name — cache key.
 * Changing the model invalidates the cache automatically.
 */
function hashPlaces() {
  const h = crypto.createHash('md5');
  h.update(`model:${EMBED_MODEL}\n`);
  for (const p of places) h.update(`${p.id}:${placeToText(p)}\n`);
  return h.digest('hex');
}

/**
 * Build embeddings for all places. Loads from disk cache if places + model
 * haven't changed. Safe to call multiple times.
 */
async function buildEmbeddings() {
  if (!hasKey) {
    console.warn('[AI/embed] Skipped — GEMINI_API_KEY not set');
    return;
  }

  const version = hashPlaces();

  // Try disk cache first
  if (fs.existsSync(CACHE_FILE)) {
    try {
      const cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      if (cache.version === version && cache.vectors) {
        placeEmbeddings = cache.vectors;
        ready = true;
        console.log(
          `[AI/embed] Loaded ${Object.keys(placeEmbeddings).length} cached embeddings`
        );
        return;
      }
    } catch (e) {
      console.warn('[AI/embed] Cache read failed, rebuilding:', e.message);
    }
  }

  console.log(
    `[AI/embed] Building embeddings for ${places.length} places via ${EMBED_MODEL}…`
  );
  const texts = places.map(placeToText);

  // Gemini caps batchEmbedContents at ~100 inputs per request — chunk it.
  placeEmbeddings = {};
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const chunk = texts.slice(i, i + BATCH_SIZE);
    const vectors = await embedBatch(chunk, { model: EMBED_MODEL });
    vectors.forEach((vec, j) => {
      placeEmbeddings[places[i + j].id] = vec;
    });
  }

  fs.writeFileSync(
    CACHE_FILE,
    JSON.stringify({ version, vectors: placeEmbeddings })
  );
  ready = true;
  console.log(
    `[AI/embed] Built & cached ${Object.keys(placeEmbeddings).length} embeddings`
  );
}

/**
 * Cosine similarity between two vectors of equal length.
 */
function cosine(a, b) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

/**
 * Find places semantically similar to a set of seed place IDs, within a city.
 * Uses the mean of seed embeddings as the "taste centroid".
 */
function findSimilar(seedIds, cityId, { topK = 20, exclude = [] } = {}) {
  if (!ready || !placeEmbeddings) return [];
  const seeds = seedIds.map(id => placeEmbeddings[id]).filter(Boolean);
  if (seeds.length === 0) return [];

  const dim = seeds[0].length;
  const centroid = new Array(dim).fill(0);
  for (const v of seeds) {
    for (let i = 0; i < dim; i++) centroid[i] += v[i] / seeds.length;
  }

  const excludeSet = new Set(exclude);
  return places
    .filter(
      p =>
        p.cityId === cityId &&
        !excludeSet.has(p.id) &&
        placeEmbeddings[p.id]
    )
    .map(p => ({ place: p, score: cosine(centroid, placeEmbeddings[p.id]) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

module.exports = { buildEmbeddings, findSimilar };
