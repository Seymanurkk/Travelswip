import { getPlaceImage, FALLBACK_IMAGE } from './getPlaceImage'

/* ============================================================
   enrichPlaces(places, queries)
   ------------------------------------------------------------
   For every place, resolves 3 image URLs from Unsplash:
     - hero        → place.image
     - secondary   → place.secondaryImage
     - atmosphere  → place.atmosphereImage

   `queries` is the JSON shape produced by image-queries.json:
     { "Ayasofya": { hero, secondary, atmosphere }, ... }

   - Skips a role if the place already has a non-empty value
     for that field (idempotent — safe to call repeatedly).
   - Uses Promise.all for parallelism, but only 3 calls per
     place fan out, so per-page burst stays small.
   - Each call is cached in localStorage by getPlaceImage.
   ============================================================ */

const ROLE_TO_FIELD = {
  hero: 'image',
  secondary: 'secondaryImage',
  atmosphere: 'atmosphereImage',
}

async function enrichOne(place, placeQueries) {
  // Gerçek fotoğraf veya backend'den gelen Gemini önbellekli görsel zaten varsa koru
  const hasHero =
    typeof place?.image === 'string' &&
    (place.image.startsWith('http') || place.image.startsWith('/'))

  if (!placeQueries) {
    if (hasHero) return place
    return {
      ...place,
      image: FALLBACK_IMAGE,
      imageSource: 'fallback',
      isAiGenerated: false,
    }
  }

  const tasks = Object.entries(ROLE_TO_FIELD).map(async ([role, field]) => {
    const existing = place[field]
    // URL (http/https) VEYA göreli yol (/istanbul/..., /generated-places/...) — olduğu gibi koru
    if (typeof existing === 'string' && (existing.startsWith('http') || existing.startsWith('/'))) {
      return [field, existing]
    }
    const query = placeQueries[role]
    const url = query ? await getPlaceImage(query) : FALLBACK_IMAGE
    return [field, url]
  })

  const resolved = await Promise.all(tasks)
  const patch = Object.fromEntries(resolved)

  const heroIsGenerated =
    Boolean(place?.isAiGenerated) ||
    (typeof patch.image === 'string' && patch.image.startsWith('/generated-places/'))
  const heroIsFallback = patch.image === FALLBACK_IMAGE

  return {
    ...place,
    ...patch,
    imageSource: heroIsGenerated
      ? 'gemini'
      : heroIsFallback
      ? 'fallback'
      : place.imageSource || 'real',
    isAiGenerated: heroIsGenerated,
  }
}

export async function enrichPlaces(places, queries) {
  if (!Array.isArray(places)) return []
  if (!queries || typeof queries !== 'object') return places

  return Promise.all(places.map((place) => enrichOne(place, queries[place.name])))
}
