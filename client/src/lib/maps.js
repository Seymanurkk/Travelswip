// Resmi Google Maps URL üreticisi (Mobil uygulama + Web tarayıcı uyumlu)

export function buildGoogleMapsPlaceUrl(lat, lng, name = '') {
  if (typeof lat === 'number' && typeof lng === 'number') {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
  }
  if (name) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}`
  }
  return 'https://www.google.com/maps'
}

export function buildGoogleMapsDirectionsUrl(stops, mode = 'walking', startLocation = null) {
  const validStops = (stops || []).filter(
    (s) => typeof s.lat === 'number' && typeof s.lng === 'number'
  )
  if (validStops.length === 0) return null

  const travelmode = mode === 'driving' ? 'driving' : 'walking'
  const points = []

  if (
    startLocation &&
    typeof startLocation.lat === 'number' &&
    typeof startLocation.lng === 'number'
  ) {
    points.push(`${startLocation.lat},${startLocation.lng}`)
  }

  for (const s of validStops) {
    points.push(`${s.lat},${s.lng}`)
  }

  if (points.length === 1) {
    return `https://www.google.com/maps/dir/?api=1&destination=${points[0]}&travelmode=${travelmode}`
  }

  const origin = points[0]
  const destination = points[points.length - 1]
  // Google Maps resmi API URL'si en fazla 9 ara durak (waypoints) destekler
  const waypoints = points.slice(1, -1).slice(0, 9)

  const params = new URLSearchParams({
    api: '1',
    origin,
    destination,
    travelmode,
  })
  if (waypoints.length > 0) {
    params.set('waypoints', waypoints.join('|'))
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`
}

export function openInGoogleMaps(url) {
  if (!url) return
  window.open(url, '_blank', 'noopener,noreferrer')
}
