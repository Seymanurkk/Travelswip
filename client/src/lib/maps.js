/**
 * Cross-platform Google Maps Directions & Place URL utilities.
 * Uses official Google Maps URLs (api=1):
 *  - Automatically launches Google Maps mobile app on iOS/Android when installed
 *  - Seamlessly falls back to Google Maps web when app is unavailable or on desktop
 */

export function buildPlaceMapsUrl(place) {
  if (!place) return null
  if (place.mapsUrl) return place.mapsUrl
  if (typeof place.lat === 'number' && typeof place.lng === 'number') {
    return `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`
  }
  if (place.name) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name)}`
  }
  return null
}

export function buildSingleDirectionUrl(lat, lng, mode = 'walking', origin = null) {
  const travelmode = mode === 'driving' ? 'driving' : 'walking'
  const params = new URLSearchParams({
    api: '1',
    destination: `${lat},${lng}`,
    travelmode,
  })
  if (origin && typeof origin.lat === 'number' && typeof origin.lng === 'number') {
    params.set('origin', `${origin.lat},${origin.lng}`)
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`
}

export function buildMultiStopRouteUrl(stops, mode = 'walking', startPoint = null) {
  if (!Array.isArray(stops) || stops.length === 0) return null
  const travelmode = mode === 'driving' ? 'driving' : 'walking'
  const coords = stops
    .filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number')
    .map((s) => `${s.lat},${s.lng}`)

  if (coords.length === 0) return null
  const hasStart = startPoint && typeof startPoint.lat === 'number' && typeof startPoint.lng === 'number'

  if (!hasStart && coords.length === 1) {
    return buildSingleDirectionUrl(stops[0].lat, stops[0].lng, mode)
  }

  const origin = hasStart ? `${startPoint.lat},${startPoint.lng}` : coords[0]
  const destination = coords[coords.length - 1]
  const midPoints = hasStart ? coords.slice(0, -1) : coords.slice(1, -1)
  const waypoints = midPoints.slice(0, 9).join('|')

  const params = new URLSearchParams({
    api: '1',
    origin,
    destination,
    travelmode,
  })
  if (waypoints) params.set('waypoints', waypoints)
  return `https://www.google.com/maps/dir/?${params.toString()}`
}

export function openInGoogleMaps(url) {
  if (!url) return
  window.open(url, '_blank', 'noopener,noreferrer')
}
