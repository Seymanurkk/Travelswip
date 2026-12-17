/**
 * Centralized persistent user data layer (localStorage).
 * Keeps favorites, liked places pool, saved routes, planned events,
 * completed trips, discovery history, and profile synced across screens.
 */

export const STORAGE_KEYS = {
  ONBOARDED: 'tswipe.onboarded',
  PROFILE: 'tswipe.profile',
  FAV_CITIES: 'tswipe.favCities',
  FAV_PLACES: 'tswipe.favPlaces',
  LIKED_POOL: 'tswipe.likedPool',
  FAV_EVENTS: 'tswipe.favEvents',
  SAVED_ROUTES: 'tswipe.savedRoutes',
  COMPLETED_TRIPS: 'tswipe.completedTrips',
  RECENT_PLACES: 'tswipe.recentPlaces',
  ADMIN_TOKEN: 'tswipe.adminToken',
}

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    window.dispatchEvent(new CustomEvent('tswipe:storage', { detail: { key } }))
  } catch {
    // quota exceeded or private mode
  }
}

// Profile
export function getProfile() {
  return readJSON(STORAGE_KEYS.PROFILE, { name: '', email: '', city: '', hobbies: [] })
}
export function saveProfile(profile) {
  writeJSON(STORAGE_KEYS.PROFILE, profile)
}

// Favorite Cities (IDs)
export function getFavCities() {
  const arr = readJSON(STORAGE_KEYS.FAV_CITIES, [])
  return Array.isArray(arr) ? arr : []
}
export function toggleFavCity(cityId) {
  const cur = new Set(getFavCities())
  cur.has(cityId) ? cur.delete(cityId) : cur.add(cityId)
  const next = [...cur]
  writeJSON(STORAGE_KEYS.FAV_CITIES, next)
  return next
}

// Favorite / Liked Places Pool (full compact place objects so they never vanish)
export function getSavedPlaces() {
  const arr = readJSON(STORAGE_KEYS.LIKED_POOL, [])
  return Array.isArray(arr) ? arr : []
}
export function isPlaceSaved(placeId) {
  return getSavedPlaces().some((p) => String(p.id) === String(placeId))
}
export function toggleSavedPlace(place) {
  if (!place?.id) return getSavedPlaces()
  const list = getSavedPlaces()
  const exists = list.some((p) => String(p.id) === String(place.id))
  const next = exists
    ? list.filter((p) => String(p.id) !== String(place.id))
    : [{ ...place, savedAt: new Date().toISOString() }, ...list]
  writeJSON(STORAGE_KEYS.LIKED_POOL, next)
  return next
}
export function addPlacesToPool(places) {
  if (!Array.isArray(places) || places.length === 0) return getSavedPlaces()
  const list = getSavedPlaces()
  const byId = new Map(list.map((p) => [String(p.id), p]))
  for (const p of places) {
    if (p?.id && !p.startsAt) {
      byId.set(String(p.id), { ...p, savedAt: byId.get(String(p.id))?.savedAt || new Date().toISOString() })
    }
  }
  const next = [...byId.values()]
  writeJSON(STORAGE_KEYS.LIKED_POOL, next)
  return next
}

// Recently viewed places
export function getRecentPlaces() {
  const arr = readJSON(STORAGE_KEYS.RECENT_PLACES, [])
  return Array.isArray(arr) ? arr : []
}
export function pushRecentPlace(place) {
  if (!place?.id) return
  const list = getRecentPlaces().filter((p) => String(p.id) !== String(place.id))
  const next = [{ ...place, viewedAt: new Date().toISOString() }, ...list].slice(0, 12)
  writeJSON(STORAGE_KEYS.RECENT_PLACES, next)
}

// Favorite / Planned Events
export function getFavEventIds() {
  const arr = readJSON(STORAGE_KEYS.FAV_EVENTS, [])
  return Array.isArray(arr) ? arr : []
}
export function toggleFavEvent(eventId) {
  const cur = new Set(getFavEventIds())
  cur.has(eventId) ? cur.delete(eventId) : cur.add(eventId)
  const next = [...cur]
  writeJSON(STORAGE_KEYS.FAV_EVENTS, next)
  return next
}

// Saved Routes
export function getSavedRoutes() {
  const arr = readJSON(STORAGE_KEYS.SAVED_ROUTES, [])
  return Array.isArray(arr) ? arr : []
}
export function saveRouteItem(routeRecord) {
  const list = getSavedRoutes()
  const id = routeRecord.id || `route-${Date.now()}`
  const record = {
    ...routeRecord,
    id,
    savedAt: routeRecord.savedAt || new Date().toISOString(),
    completed: Boolean(routeRecord.completed),
  }
  const filtered = list.filter((r) => r.id !== id)
  const next = [record, ...filtered]
  writeJSON(STORAGE_KEYS.SAVED_ROUTES, next)
  return record
}
export function deleteSavedRoute(routeId) {
  const next = getSavedRoutes().filter((r) => r.id !== routeId)
  writeJSON(STORAGE_KEYS.SAVED_ROUTES, next)
  return next
}
export function toggleRouteCompleted(routeId) {
  const next = getSavedRoutes().map((r) =>
    r.id === routeId
      ? { ...r, completed: !r.completed, completedAt: !r.completed ? new Date().toISOString() : null }
      : r
  )
  writeJSON(STORAGE_KEYS.SAVED_ROUTES, next)
  return next
}

export function clearAllUserData() {
  Object.values(STORAGE_KEYS).forEach((k) => {
    if (k !== STORAGE_KEYS.ADMIN_TOKEN) {
      try { localStorage.removeItem(k) } catch {}
    }
  })
  try { localStorage.removeItem('travelswipe.hintSeen.v1') } catch {}
}
