import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { apiFetch, getAuthToken, setAuthToken } from '../lib/api'

const KEYS = {
  profile:    'tswipe.profile',
  favCities:  'tswipe.favCities',
  favPlaces:  'tswipe.favPlaces',
  favEvents:  'tswipe.favEvents',
  attending:  'tswipe.attendingEvents',
  likedPool:  'tswipe.likedPool',
  savedRoutes:'tswipe.savedRoutes',
  history:    'tswipe.history',
  homeCity:   'tswipe.homeCity',
}

function readLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch { return fallback }
}

function writeLS(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)) } catch {}
}

const AppContext = createContext(null)

export function AppProvider({ children }) {
  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)

  // Global katalog verisi
  const [cities, setCities] = useState([])
  const [citiesLoading, setCitiesLoading] = useState(true)
  const [eventMeta, setEventMeta] = useState({ active: 0, expired: 0, total: 0 })

  // Kullanıcı / Misafir verileri
  const [homeCityId, setHomeCityIdState] = useState(() => readLS(KEYS.homeCity, 'istanbul'))
  const [hobbies, setHobbiesState] = useState(() => {
    const p = readLS(KEYS.profile, {})
    return Array.isArray(p.hobbies) ? p.hobbies : []
  })
  const [favCities, setFavCities] = useState(() => readLS(KEYS.favCities, []))
  const [favPlaces, setFavPlaces] = useState(() => readLS(KEYS.favPlaces, []))
  const [favEvents, setFavEvents] = useState(() => readLS(KEYS.favEvents, []))
  const [attendingEvents, setAttendingEvents] = useState(() => readLS(KEYS.attending, []))
  const [likedPool, setLikedPool] = useState(() => readLS(KEYS.likedPool, []))
  const [savedRoutes, setSavedRoutes] = useState(() => readLS(KEYS.savedRoutes, []))
  const [history, setHistory] = useState(() => readLS(KEYS.history, []))

  const hydrateFromUser = useCallback((u) => {
    if (!u) return
    setUser(u)
    if (u.city) {
      setHomeCityIdState(u.city)
      writeLS(KEYS.homeCity, u.city)
    }
    if (Array.isArray(u.hobbies)) setHobbiesState(u.hobbies)
    if (Array.isArray(u.favCities)) { setFavCities(u.favCities); writeLS(KEYS.favCities, u.favCities) }
    if (Array.isArray(u.favPlaces)) { setFavPlaces(u.favPlaces); writeLS(KEYS.favPlaces, u.favPlaces) }
    if (Array.isArray(u.favEvents)) { setFavEvents(u.favEvents); writeLS(KEYS.favEvents, u.favEvents) }
    if (Array.isArray(u.attendingEvents)) { setAttendingEvents(u.attendingEvents); writeLS(KEYS.attending, u.attendingEvents) }
    if (Array.isArray(u.likedPool)) { setLikedPool(u.likedPool); writeLS(KEYS.likedPool, u.likedPool) }
    if (Array.isArray(u.savedRoutes)) { setSavedRoutes(u.savedRoutes); writeLS(KEYS.savedRoutes, u.savedRoutes) }
    if (Array.isArray(u.history)) { setHistory(u.history); writeLS(KEYS.history, u.history) }
  }, [])

  const refreshCatalog = useCallback(async () => {
    setCitiesLoading(true)
    try {
      const [cityList, evStatus] = await Promise.all([
        apiFetch('/api/places/cities').catch(() => []),
        apiFetch('/api/events/meta/status').catch(() => null),
      ])
      if (Array.isArray(cityList)) setCities(cityList)
      if (evStatus?.counts) setEventMeta(evStatus.counts)
    } finally {
      setCitiesLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshCatalog()
  }, [refreshCatalog])

  // Açılışta token varsa oturumu doğrula
  useEffect(() => {
    const token = getAuthToken()
    if (!token) {
      setAuthReady(true)
      return
    }
    apiFetch('/api/auth/me')
      .then(data => {
        if (data?.user) hydrateFromUser(data.user)
      })
      .catch(() => {
        setAuthToken(null)
        setUser(null)
      })
      .finally(() => setAuthReady(true))
  }, [hydrateFromUser])

  const syncGuestDataToAccount = useCallback(async () => {
    try {
      const data = await apiFetch('/api/user/sync', {
        method: 'POST',
        body: {
          city: homeCityId,
          hobbies,
          favCities,
          favPlaces,
          favEvents,
          attendingEvents,
          likedPool,
          savedRoutes,
          history,
        },
      })
      if (data?.user) hydrateFromUser(data.user)
    } catch {}
  }, [homeCityId, hobbies, favCities, favPlaces, favEvents, attendingEvents, likedPool, savedRoutes, history, hydrateFromUser])

  const login = useCallback(async ({ email, password }) => {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    })
    setAuthToken(data.token)
    hydrateFromUser(data.user)
    await syncGuestDataToAccount()
    return data.user
  }, [hydrateFromUser, syncGuestDataToAccount])

  const register = useCallback(async ({ name, email, password, city }) => {
    const data = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: { name, email, password, city: city || homeCityId, hobbies },
    })
    setAuthToken(data.token)
    hydrateFromUser(data.user)
    await syncGuestDataToAccount()
    return data.user
  }, [homeCityId, hobbies, hydrateFromUser, syncGuestDataToAccount])

  const setupAdmin = useCallback(async ({ name, email, password }) => {
    const data = await apiFetch('/api/auth/setup-admin', {
      method: 'POST',
      body: { name, email, password },
    })
    setAuthToken(data.token)
    hydrateFromUser(data.user)
    return data.user
  }, [hydrateFromUser])

  const logout = useCallback(() => {
    setAuthToken(null)
    setUser(null)
  }, [])

  const setHomeCityId = useCallback((cityId) => {
    setHomeCityIdState(cityId)
    writeLS(KEYS.homeCity, cityId)
    if (getAuthToken()) {
      apiFetch('/api/user/profile', { method: 'PUT', body: { city: cityId } })
        .then(d => d?.user && setUser(d.user))
        .catch(() => {})
    }
  }, [])

  const updateProfile = useCallback(async (patch) => {
    const cur = readLS(KEYS.profile, {})
    const merged = { ...cur, ...patch }
    writeLS(KEYS.profile, merged)
    if (Array.isArray(patch.hobbies)) setHobbiesState(patch.hobbies)
    if (patch.city) {
      setHomeCityIdState(patch.city)
      writeLS(KEYS.homeCity, patch.city)
    }
    if (getAuthToken()) {
      const data = await apiFetch('/api/user/profile', { method: 'PUT', body: patch })
      if (data?.user) hydrateFromUser(data.user)
      return data?.user
    }
    return merged
  }, [hydrateFromUser])

  const toggleCollection = useCallback((kind, id) => {
    const map = {
      city:      [favCities, setFavCities, KEYS.favCities],
      place:     [favPlaces, setFavPlaces, KEYS.favPlaces],
      event:     [favEvents, setFavEvents, KEYS.favEvents],
      attending: [attendingEvents, setAttendingEvents, KEYS.attending],
      pool:      [likedPool, setLikedPool, KEYS.likedPool],
    }
    const entry = map[kind]
    if (!entry || id === undefined || id === null) return
    const [, setter, storageKey] = entry
    setter(prev => {
      const strId = String(id)
      const exists = prev.some(x => String(x) === strId)
      const next = exists ? prev.filter(x => String(x) !== strId) : [id, ...prev]
      writeLS(storageKey, next)
      return next
    })
    if (getAuthToken()) {
      apiFetch('/api/user/favorites/toggle', { method: 'POST', body: { kind, id } })
        .then(d => d?.user && setUser(d.user))
        .catch(() => {})
    }
  }, [favCities, favPlaces, favEvents, attendingEvents, likedPool])

  const addToLikedPool = useCallback((placeIds) => {
    const ids = Array.isArray(placeIds) ? placeIds : [placeIds]
    setLikedPool(prev => {
      const set = new Set(prev.map(String))
      const additions = ids.filter(id => id !== undefined && !set.has(String(id)))
      if (additions.length === 0) return prev
      const next = [...additions, ...prev]
      writeLS(KEYS.likedPool, next)
      if (getAuthToken()) {
        additions.forEach(id => {
          apiFetch('/api/user/favorites/toggle', { method: 'POST', body: { kind: 'pool', id } }).catch(() => {})
        })
      }
      return next
    })
  }, [])

  const recordHistory = useCallback((item) => {
    if (!item?.id || !item?.name) return
    const entry = {
      id: item.id,
      type: item.type || 'place',
      name: item.name,
      cityId: item.cityId,
      cityName: item.cityName || '',
      image: item.image || '',
      category: item.category || '',
      visitedAt: new Date().toISOString(),
    }
    setHistory(prev => {
      const filtered = prev.filter(h => !(String(h.id) === String(entry.id) && h.type === entry.type))
      const next = [entry, ...filtered].slice(0, 40)
      writeLS(KEYS.history, next)
      return next
    })
    if (getAuthToken()) {
      apiFetch('/api/user/history', { method: 'POST', body: entry }).catch(() => {})
    }
  }, [])

  const saveRoute = useCallback(async (routeObj) => {
    const id = routeObj.id || `rt_${Date.now()}`
    const full = {
      ...routeObj,
      id,
      completed: Boolean(routeObj.completed),
      createdAt: routeObj.createdAt || new Date().toISOString(),
    }
    setSavedRoutes(prev => {
      const next = [full, ...prev.filter(r => r.id !== id)].slice(0, 50)
      writeLS(KEYS.savedRoutes, next)
      return next
    })
    if (getAuthToken()) {
      try {
        const res = await apiFetch('/api/user/routes', { method: 'POST', body: full })
        if (res?.user) hydrateFromUser(res.user)
      } catch {}
    }
    return full
  }, [hydrateFromUser])

  const toggleRouteCompleted = useCallback(async (routeId) => {
    let nextCompleted = false
    setSavedRoutes(prev => {
      const next = prev.map(r => {
        if (r.id !== routeId) return r
        nextCompleted = !r.completed
        return { ...r, completed: nextCompleted, completedAt: nextCompleted ? new Date().toISOString() : null }
      })
      writeLS(KEYS.savedRoutes, next)
      return next
    })
    if (getAuthToken()) {
      apiFetch(`/api/user/routes/${routeId}`, { method: 'PATCH', body: { completed: nextCompleted } })
        .then(d => d?.user && setUser(d.user))
        .catch(() => {})
    }
  }, [])

  const deleteSavedRoute = useCallback(async (routeId) => {
    setSavedRoutes(prev => {
      const next = prev.filter(r => r.id !== routeId)
      writeLS(KEYS.savedRoutes, next)
      return next
    })
    if (getAuthToken()) {
      apiFetch(`/api/user/routes/${routeId}`, { method: 'DELETE' })
        .then(d => d?.user && setUser(d.user))
        .catch(() => {})
    }
  }, [])

  const value = {
    user,
    authReady,
    isAdmin: user?.role === 'admin',
    login,
    register,
    setupAdmin,
    logout,
    updateProfile,
    cities,
    citiesLoading,
    refreshCatalog,
    eventMeta,
    homeCityId,
    setHomeCityId,
    hobbies,
    favCities,
    favPlaces,
    favEvents,
    attendingEvents,
    likedPool,
    savedRoutes,
    history,
    toggleCollection,
    addToLikedPool,
    recordHistory,
    saveRoute,
    toggleRouteCompleted,
    deleteSavedRoute,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
