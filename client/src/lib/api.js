// Merkezi API istemcisi ve Google Maps Directions yardımcı fonksiyonları

const TOKEN_KEY = 'tswipe.authToken'

export function getAuthToken() {
  try { return localStorage.getItem(TOKEN_KEY) || null } catch { return null }
}

export function setAuthToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {}
}

export async function apiFetch(url, options = {}) {
  const token = getAuthToken()
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  }

  const res = await fetch(url, {
    ...options,
    headers,
    body: options.body && typeof options.body !== 'string'
      ? JSON.stringify(options.body)
      : options.body,
  })

  let data = null
  try { data = await res.json() } catch {}

  if (!res.ok) {
    const err = new Error(data?.error || data?.message || `İstek başarısız (${res.status})`)
    err.status = res.status
    err.data = data
    throw err
  }
  return data
}

// Resmi Google Maps Directions URL üretici (mobil uygulama + masaüstü web uyumlu)
export function buildGoogleMapsRouteUrl(stops, mode = 'walking', startPoint = null) {
  if (!Array.isArray(stops) || stops.length === 0) return null
  const travelmode = mode === 'driving' ? 'driving' : 'walking'
  const pts = []

  if (startPoint && Number.isFinite(Number(startPoint.lat)) && Number.isFinite(Number(startPoint.lng))) {
    pts.push({ lat: Number(startPoint.lat), lng: Number(startPoint.lng) })
  }
  for (const s of stops) {
    if (typeof s?.lat === 'number' && typeof s?.lng === 'number') {
      pts.push({ lat: s.lat, lng: s.lng })
    }
  }
  if (pts.length === 0) return null
  if (pts.length === 1) {
    return `https://www.google.com/maps/dir/?api=1&destination=${pts[0].lat},${pts[0].lng}&travelmode=${travelmode}`
  }

  // En fazla 10 nokta (origin + 8 waypoint + destination)
  const slice = pts.slice(0, 10)
  const params = new URLSearchParams({
    api: '1',
    origin: `${slice[0].lat},${slice[0].lng}`,
    destination: `${slice[slice.length - 1].lat},${slice[slice.length - 1].lng}`,
    travelmode,
  })
  const mid = slice.slice(1, -1).map(p => `${p.lat},${p.lng}`).join('|')
  if (mid) params.set('waypoints', mid)
  return `https://www.google.com/maps/dir/?${params.toString()}`
}

export function buildGoogleMapsPlaceUrl(lat, lng) {
  if (typeof lat !== 'number' || typeof lng !== 'number') return null
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
}

export const CATEGORY_LABELS = {
  landmark:    { label: 'Tarihi & İkonik', emoji: '🏛️', color: '#A855F7' },
  museum:      { label: 'Müze',            emoji: '🏺', color: '#6366F1' },
  nature:      { label: 'Doğal Güzellik',  emoji: '🌿', color: '#10B981' },
  beach:       { label: 'Plaj & Sahil',    emoji: '🏖️', color: '#06B6D4' },
  viewpoint:   { label: 'Manzara',         emoji: '🌅', color: '#F59E0B' },
  photo:       { label: 'Fotoğraf',        emoji: '📸', color: '#EC4899' },
  romantic:    { label: 'Romantik',        emoji: '💜', color: '#D946EF' },
  experience:  { label: 'Aktivite',        emoji: '✨', color: '#F97316' },
  park:        { label: 'Park & Yürüyüş',  emoji: '🌳', color: '#22C55E' },
  culture:     { label: 'Kültür',          emoji: '🎭', color: '#8B5CF6' },
  gallery:     { label: 'Sanat & Galeri',  emoji: '🎨', color: '#EC4899' },
  food:        { label: 'Yerel Lezzet',    emoji: '🍽️', color: '#EF4444' },
  shopping:    { label: 'Çarşı & Alışveriş', emoji: '🛍️', color: '#EAB308' },
  concert:     { label: 'Konser',          emoji: '🎵', color: '#A855F7' },
  festival:    { label: 'Festival',        emoji: '🎉', color: '#EC4899' },
  workshop:    { label: 'Workshop',        emoji: '🎨', color: '#F59E0B' },
  exhibition:  { label: 'Sergi',           emoji: '🖼️', color: '#3B82F6' },
  performance: { label: 'Tiyatro & Gösteri', emoji: '🎭', color: '#06B6D4' },
  comedy:      { label: 'Stand-Up',        emoji: '🎤', color: '#EF4444' },
  sports:      { label: 'Spor',            emoji: '🏃', color: '#10B981' },
  outdoor:     { label: 'Açık Hava',       emoji: '⛺', color: '#22C55E' },
  cultural:    { label: 'Kültürel',        emoji: '🏛️', color: '#8B5CF6' },
  university:  { label: 'Üniversite',      emoji: '🎓', color: '#3B82F6' },
  kids:        { label: 'Çocuk',           emoji: '🎈', color: '#F472B6' },
  cinema:      { label: 'Sinema',          emoji: '🎬', color: '#6366F1' },
  local:       { label: 'Yerel Org.',      emoji: '🤝', color: '#14B8A6' },
}

export function getCategoryMeta(cat) {
  return CATEGORY_LABELS[cat] || { label: cat || 'Genel', emoji: '📍', color: '#A855F7' }
}
