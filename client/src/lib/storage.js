// Merkezi kullanıcı kalıcılığı + isteğe bağlı sunucu senkronizasyonu

export const KEYS = {
  PROFILE: 'tswipe.profile',
  FAV_CITIES: 'tswipe.favCities',
  FAV_PLACES: 'tswipe.favPlaces',
  FAV_EVENTS: 'tswipe.favEvents',
  SAVED_ROUTES: 'tswipe.savedRoutes',
  COMPLETED_TRIPS: 'tswipe.completedTrips',
  RECENT_PLACES: 'tswipe.recentPlaces',
  LIKED_POOL: 'tswipe.likedPool',
  USER_TOKEN: 'tswipe.userToken',
  ADMIN_TOKEN: 'tswipe.adminToken',
  ONBOARDED: 'tswipe.onboarded',
}

export function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* quota */
  }
}

export function getUserToken() {
  try { return localStorage.getItem(KEYS.USER_TOKEN) || '' } catch { return '' }
}

export function setUserToken(token) {
  try {
    if (token) localStorage.setItem(KEYS.USER_TOKEN, token)
    else localStorage.removeItem(KEYS.USER_TOKEN)
  } catch {}
}

export function getAdminToken() {
  try { return localStorage.getItem(KEYS.ADMIN_TOKEN) || '' } catch { return '' }
}

export function setAdminToken(token) {
  try {
    if (token) localStorage.setItem(KEYS.ADMIN_TOKEN, token)
    else localStorage.removeItem(KEYS.ADMIN_TOKEN)
  } catch {}
}

// Sunucu ile arka plan profil senkronizasyonu (giriş yapılmışsa)
let syncTimer = null
export function scheduleUserSync() {
  const token = getUserToken()
  if (!token) return
  if (syncTimer) clearTimeout(syncTimer)
  syncTimer = setTimeout(() => {
    const profile = readJSON(KEYS.PROFILE, {})
    const payload = {
      name: profile.name || '',
      city: profile.city || '',
      hobbies: Array.isArray(profile.hobbies) ? profile.hobbies : [],
      favCities: readJSON(KEYS.FAV_CITIES, []),
      favPlaces: readJSON(KEYS.FAV_PLACES, []),
      favEvents: readJSON(KEYS.FAV_EVENTS, []),
      savedRoutes: readJSON(KEYS.SAVED_ROUTES, []),
      completedTrips: readJSON(KEYS.COMPLETED_TRIPS, []),
      recentPlaces: readJSON(KEYS.RECENT_PLACES, []),
    }
    fetch('/api/user/profile', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    }).catch(() => {})
  }, 500)
}

export function hydrateFromServerUser(user) {
  if (!user) return
  const curProfile = readJSON(KEYS.PROFILE, {})
  writeJSON(KEYS.PROFILE, {
    ...curProfile,
    name: user.name || curProfile.name || '',
    email: user.email || curProfile.email || '',
    city: user.city || curProfile.city || '',
    hobbies: Array.isArray(user.hobbies) ? user.hobbies : curProfile.hobbies || [],
  })
  if (Array.isArray(user.favCities)) writeJSON(KEYS.FAV_CITIES, user.favCities)
  if (Array.isArray(user.favPlaces)) writeJSON(KEYS.FAV_PLACES, user.favPlaces)
  if (Array.isArray(user.favEvents)) writeJSON(KEYS.FAV_EVENTS, user.favEvents)
  if (Array.isArray(user.savedRoutes)) writeJSON(KEYS.SAVED_ROUTES, user.savedRoutes)
  if (Array.isArray(user.completedTrips)) writeJSON(KEYS.COMPLETED_TRIPS, user.completedTrips)
  if (Array.isArray(user.recentPlaces)) writeJSON(KEYS.RECENT_PLACES, user.recentPlaces)
}

export function toggleFavoritePlace(place) {
  if (!place || place.id == null) return []
  const list = readJSON(KEYS.FAV_PLACES, [])
  const exists = list.some((p) => String(p.id) === String(place.id))
  const next = exists
    ? list.filter((p) => String(p.id) !== String(place.id))
    : [
        {
          id: place.id,
          cityId: place.cityId,
          cityName: place.cityName || '',
          name: place.name,
          category: place.category,
          image: place.image || '',
          rating: place.rating || null,
          duration: place.duration || 60,
          lat: place.lat,
          lng: place.lng,
          address: place.address || '',
          savedAt: new Date().toISOString(),
        },
        ...list,
      ]
  writeJSON(KEYS.FAV_PLACES, next)
  scheduleUserSync()
  return next
}

export function isPlaceFavorited(placeId) {
  const list = readJSON(KEYS.FAV_PLACES, [])
  return list.some((p) => String(p.id) === String(placeId))
}

export function addToLikedPool(places, cityId) {
  if (!Array.isArray(places) || places.length === 0) return
  const pool = readJSON(KEYS.LIKED_POOL, [])
  const byKey = new Map(pool.map((p) => [`${p.cityId || cityId}:${p.id}`, p]))
  for (const p of places) {
    if (!p || p.id == null) continue
    const k = `${p.cityId || cityId}:${p.id}`
    byKey.set(k, {
      id: p.id,
      cityId: p.cityId || cityId,
      name: p.name,
      category: p.category,
      image: p.image || '',
      duration: p.duration || 60,
      lat: p.lat,
      lng: p.lng,
      rating: p.rating || null,
      addedAt: new Date().toISOString(),
    })
  }
  writeJSON(KEYS.LIKED_POOL, Array.from(byKey.values()).slice(0, 120))
}

export function recordRecentPlace(place, cityName = '') {
  if (!place || place.id == null) return
  const list = readJSON(KEYS.RECENT_PLACES, [])
  const filtered = list.filter((p) => String(p.id) !== String(place.id))
  const next = [
    {
      id: place.id,
      cityId: place.cityId,
      cityName: cityName || place.cityName || '',
      name: place.name,
      category: place.category,
      image: place.image || '',
      rating: place.rating || null,
      duration: place.duration || 60,
      lat: place.lat,
      lng: place.lng,
      viewedAt: new Date().toISOString(),
    },
    ...filtered,
  ].slice(0, 20)
  writeJSON(KEYS.RECENT_PLACES, next)
  scheduleUserSync()
}

export function saveRouteRecord(routeObj) {
  const list = readJSON(KEYS.SAVED_ROUTES, [])
  const id = routeObj.id || `route-${Date.now()}`
  const record = {
    ...routeObj,
    id,
    savedAt: routeObj.savedAt || new Date().toISOString(),
  }
  const next = [record, ...list.filter((r) => r.id !== id)].slice(0, 30)
  writeJSON(KEYS.SAVED_ROUTES, next)
  scheduleUserSync()
  return record
}

export function deleteSavedRoute(routeId) {
  const list = readJSON(KEYS.SAVED_ROUTES, [])
  const next = list.filter((r) => r.id !== routeId)
  writeJSON(KEYS.SAVED_ROUTES, next)
  scheduleUserSync()
  return next
}

export function markTripCompleted(routeObj) {
  const list = readJSON(KEYS.COMPLETED_TRIPS, [])
  const id = routeObj.id || `trip-${Date.now()}`
  const record = {
    id,
    title: routeObj.title || `${routeObj.cityName || 'Gezi'} Rotası`,
    cityId: routeObj.cityId || '',
    cityName: routeObj.cityName || '',
    totalPlaces: routeObj.totalPlaces || 0,
    totalDistance: routeObj.totalDistance || 0,
    totalDays: routeObj.totalDays || 1,
    completedAt: new Date().toISOString(),
  }
  const next = [record, ...list.filter((t) => t.id !== id)].slice(0, 50)
  writeJSON(KEYS.COMPLETED_TRIPS, next)
  scheduleUserSync()
  return next
}
