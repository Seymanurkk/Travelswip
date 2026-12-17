import axios from 'axios'

/* ============================================================
   getPlaceImage(query) → resolves to a real Unsplash photo URL
   - Uses Unsplash Search API
   - Caches result in localStorage (key = query) so the same
     search never burns quota twice on this device
   - Falls back to FALLBACK_IMAGE if the request fails
   ============================================================ */

const UNSPLASH_KEY = import.meta.env.VITE_UNSPLASH_ACCESS_KEY
const CACHE_PREFIX = 'tswipe.img.v1:'
const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 30 // 30 days

export const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1200&q=70'

/**
 * Resolves the display image for a place following strict priority:
 *  1. Existing real place photo
 *  2. Backend-cached Gemini generated image (/generated-places/...)
 *  3. Existing FALLBACK_IMAGE
 */
export function resolvePlaceImage(place) {
  const raw = typeof place?.image === 'string' ? place.image.trim() : ''
  const isGenerated =
    Boolean(place?.isAiGenerated) ||
    place?.imageSource === 'gemini' ||
    raw.startsWith('/generated-places/')

  if (raw && !isGenerated && !raw.includes('photo-1502602898657')) {
    return { url: raw, imageSource: 'real', isAiGenerated: false }
  }
  if (raw && isGenerated) {
    return { url: raw, imageSource: 'gemini', isAiGenerated: true }
  }
  return { url: FALLBACK_IMAGE, imageSource: 'fallback', isAiGenerated: false }
}

function readCache(query) {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + query)
    if (!raw) return null
    const { url, ts } = JSON.parse(raw)
    if (!url || Date.now() - ts > CACHE_TTL_MS) return null
    return url
  } catch { return null }
}

function writeCache(query, url) {
  try {
    localStorage.setItem(CACHE_PREFIX + query, JSON.stringify({ url, ts: Date.now() }))
  } catch { /* quota exceeded — ignore */ }
}

export async function getPlaceImage(query, { orientation = 'portrait' } = {}) {
  if (!query) return FALLBACK_IMAGE

  const cached = readCache(query)
  if (cached) return cached

  if (!UNSPLASH_KEY) {
    console.warn('[getPlaceImage] VITE_UNSPLASH_ACCESS_KEY is missing — using fallback')
    return FALLBACK_IMAGE
  }

  try {
    const res = await axios.get('https://api.unsplash.com/search/photos', {
      params: { query, per_page: 1, orientation },
      headers: { Authorization: `Client-ID ${UNSPLASH_KEY}` },
      timeout: 8000,
    })
    const url = res.data?.results?.[0]?.urls?.regular
    if (!url) return FALLBACK_IMAGE
    writeCache(query, url)
    return url
  } catch (err) {
    console.error('[getPlaceImage] error:', err?.response?.status || err.message)
    return FALLBACK_IMAGE
  }
}
