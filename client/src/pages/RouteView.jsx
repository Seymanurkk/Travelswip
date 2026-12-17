import { useState, useEffect, useRef, useMemo } from 'react'
import { buildGoogleMapsDirectionsUrl, openInGoogleMaps } from '../lib/maps'
import {
  saveRouteRecord,
  markTripCompleted,
  toggleFavoritePlace,
  isPlaceFavorited,
} from '../lib/storage'

function fmtShort(min) {
  const h = Math.floor(min / 60)
  const m = min % 60
  if (h === 0) return `${m}dk`
  if (m === 0) return `${h}sa`
  return `${h}sa ${m}dk`
}

function formatTripRangeShort(tripDates) {
  if (!tripDates?.start || !tripDates?.end) return ''
  const opts = { day: 'numeric', month: 'short' }
  const s = new Date(tripDates.start).toLocaleDateString('tr-TR', opts)
  const e = new Date(tripDates.end).toLocaleDateString('tr-TR', opts)
  return `${s} – ${e}`
}

function navigateTo(lat, lng, mode = 'walking') {
  openInGoogleMaps(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=${mode}`)
}

function openFullRoute(stops, mode = 'walking', startLocation = null) {
  const url = buildGoogleMapsDirectionsUrl(stops, mode, startLocation)
  if (url) openInGoogleMaps(url)
}

function getTimeSlotLabel(timeStr) {
  if (!timeStr || !String(timeStr).includes(':')) return null
  const [h] = String(timeStr).split(':').map(Number)
  if (h < 12) return { key: 'morning', label: '🌅 Sabah', color: 'text-amber-300 bg-amber-500/15 border-amber-400/30' }
  if (h < 17) return { key: 'afternoon', label: '☀️ Öğle', color: 'text-sky-300 bg-sky-500/15 border-sky-400/30' }
  return { key: 'evening', label: '🌙 Akşam', color: 'text-purple-300 bg-purple-500/15 border-purple-400/30' }
}

// Renkli durak paleti — her durak için döngüsel
const STOP_COLORS = [
  { hex: '#A855F7', tint: 'rgba(168,85,247,0.14)', soft: 'rgba(168,85,247,0.22)', glow: 'rgba(168,85,247,0.35)' }, // purple
  { hex: '#3B82F6', tint: 'rgba(59,130,246,0.14)',  soft: 'rgba(59,130,246,0.22)',  glow: 'rgba(59,130,246,0.35)'  }, // blue
  { hex: '#10B981', tint: 'rgba(16,185,129,0.14)',  soft: 'rgba(16,185,129,0.22)',  glow: 'rgba(16,185,129,0.35)'  }, // green
  { hex: '#F59E0B', tint: 'rgba(245,158,11,0.14)',  soft: 'rgba(245,158,11,0.22)',  glow: 'rgba(245,158,11,0.35)'  }, // amber
  { hex: '#EC4899', tint: 'rgba(236,72,153,0.14)',  soft: 'rgba(236,72,153,0.22)',  glow: 'rgba(236,72,153,0.35)'  }, // pink
  { hex: '#06B6D4', tint: 'rgba(6,182,212,0.14)',   soft: 'rgba(6,182,212,0.22)',   glow: 'rgba(6,182,212,0.35)'   }, // cyan
]
const colorFor = (i) => STOP_COLORS[i % STOP_COLORS.length]

const TILE_LAYERS = {
  streets: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '© CARTO © OSM',
    subdomains: 'abcd',
    maxZoom: 20,
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '© Esri',
  },
}

// Tüm harita marker'ları için tek mor renk (referansa uygun)
const MAP_MARKER_COLOR = '#A855F7'
const MAP_MARKER_GLOW = 'rgba(168,85,247,0.55)'

// Leaflet haritasını CDN'den yükleyip render eden bileşen
function RouteMap({ stops, geometry, mode, tileType = 'streets', zoomControl = true }) {
  const mapRef = useRef(null)
  const mapInstance = useRef(null)
  const tileRef = useRef(null)

  useEffect(() => {
    if (!stops || stops.length === 0) return

    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link')
      link.id = 'leaflet-css'
      link.rel = 'stylesheet'
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
      document.head.appendChild(link)
    }

    const loadLeaflet = () => new Promise((resolve) => {
      if (window.L) { resolve(window.L); return }
      const script = document.createElement('script')
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
      script.onload = () => resolve(window.L)
      script.onerror = () => resolve(null)
      document.head.appendChild(script)
    })

    let cancelled = false
    loadLeaflet().then(L => {
      if (!L || !mapRef.current || cancelled) return

      if (mapInstance.current) {
        mapInstance.current.remove()
        mapInstance.current = null
      }

      const map = L.map(mapRef.current, { zoomControl })
      mapInstance.current = map

      const initial = TILE_LAYERS[tileType] || TILE_LAYERS.streets
      tileRef.current = L.tileLayer(initial.url, {
        attribution: initial.attribution,
        subdomains: initial.subdomains,
        maxZoom: initial.maxZoom,
      }).addTo(map)

      const lineColor = mode === 'driving' ? '#F59E0B' : MAP_MARKER_COLOR

      const markers = stops.map((stop, i) => {
        const icon = L.divIcon({
          className: '',
          html: `<div style="background:${MAP_MARKER_COLOR};color:#fff;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;border:2px solid #fff;box-shadow:0 4px 16px ${MAP_MARKER_GLOW},0 0 0 4px rgba(168,85,247,0.18)">${i + 1}</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        })
        const travelInfo = i > 0 && stop.travelTimeFromPrev
          ? `<br/><span style="color:#888">${mode === 'driving' ? '🚗' : '🚶'} ${stop.travelTimeFromPrev} dk · ${stop.distanceFromPrev} km</span>`
          : ''
        return L.marker([stop.lat, stop.lng], { icon })
          .addTo(map)
          .bindPopup(`<b>${i + 1}. ${stop.name}</b><br/>${stop.scheduledStart}–${stop.scheduledEnd}${travelInfo}`)
      })

      // Kesikli mor çizgi (referansa uygun)
      if (geometry && geometry.coordinates && geometry.coordinates.length > 0) {
        const latlngs = geometry.coordinates.map(([lng, lat]) => [lat, lng])
        L.polyline(latlngs, { color: lineColor, weight: 4, opacity: 0.95, dashArray: '10 8', lineCap: 'round' }).addTo(map)
      } else {
        const latlngs = stops.map(s => [s.lat, s.lng])
        L.polyline(latlngs, { color: lineColor, weight: 4, opacity: 0.95, dashArray: '10 8', lineCap: 'round' }).addTo(map)
      }

      const group = L.featureGroup(markers)
      map.fitBounds(group.getBounds().pad(0.25))
    })

    return () => {
      cancelled = true
      if (mapInstance.current) {
        mapInstance.current.remove()
        mapInstance.current = null
      }
    }
  }, [stops, geometry, mode, zoomControl])

  // Tile değişimi — harita yeniden kurmadan layer swap
  useEffect(() => {
    if (!mapInstance.current || !window.L) return
    const cfg = TILE_LAYERS[tileType] || TILE_LAYERS.streets
    if (tileRef.current) mapInstance.current.removeLayer(tileRef.current)
    tileRef.current = window.L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      subdomains: cfg.subdomains,
      maxZoom: cfg.maxZoom,
    }).addTo(mapInstance.current)
  }, [tileType])

  return <div ref={mapRef} style={{ width: '100%', height: '100%' }} />
}

// SVG ikonlar
const IconBack = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M15 18l-6-6 6-6" />
  </svg>
)
const IconShare = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M12 16V4m0 0l-4 4m4-4l4 4" />
    <path d="M4 14v4a2 2 0 002 2h12a2 2 0 002-2v-4" />
  </svg>
)
const IconHeart = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
  </svg>
)
const IconHeartFilled = (p) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...p}>
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
  </svg>
)
const IconPin = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
)
const IconClock = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 6v6l4 2" />
  </svg>
)
const IconWalk = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <circle cx="13" cy="4" r="2" />
    <path d="M14 20l-2-6-3 2 1-5 4-3 3 5 3 1" />
    <path d="M9 14l-2 6" />
  </svg>
)
const IconStar = (p) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...p}>
    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
  </svg>
)
const IconChevronRight = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M9 18l6-6-6-6" />
  </svg>
)
const IconChevronDown = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M6 9l6 6 6-6" />
  </svg>
)
const IconPlay = (p) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...p}>
    <path d="M8 5v14l11-7z" />
  </svg>
)
const IconEdit = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.121 2.121 0 113 3L7 19l-4 1 1-4 12.5-12.5z" />
  </svg>
)
const IconBookmark = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
  </svg>
)
const IconRoute = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M5 17a3 3 0 100-6 3 3 0 000 6z" />
    <path d="M19 7a3 3 0 100-6 3 3 0 000 6z" />
    <path d="M8 14h6a3 3 0 003-3V7" />
  </svg>
)
const IconExpand = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4" />
  </svg>
)
const IconClose = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
)
const IconSparkles = (p) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...p}>
    <path d="M12 2l1.5 4.5L18 8l-4.5 1.5L12 14l-1.5-4.5L6 8l4.5-1.5L12 2zM5 15l.75 2.25L8 18l-2.25.75L5 21l-.75-2.25L2 18l2.25-.75L5 15zM19 14l1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3z"/>
  </svg>
)

// Haversine — iki koordinat arası km
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

// Saat string ('HH:MM') → bir başvuru tarihinde dakika
function hhmmToMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
function minutesToHHMM(min) {
  const h = Math.floor((min % 1440) / 60)
  const m = Math.floor(min % 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

// Karışık rota: etkinlikler zaman çapası, yerler aralara yerleşir
//   - events: hard startsAt'a sabitlenir
//   - places: aralarda ve sonda kalan zamana yerleştirilir (öncelik: rating)
function buildMixedRoute(likedItems, startTime = '09:00', mode = 'walking') {
  if (!likedItems || likedItems.length === 0) return null

  const events = likedItems
    .filter(i => i.type === 'event' || i.startsAt)
    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))
  const places = likedItems
    .filter(i => i.type !== 'event' && !i.startsAt)
    .sort((a, b) => (b.rating || 0) - (a.rating || 0))

  // Hiç etkinlik yoksa — saf event helper'ına düş, ama events ile uyumlu olur
  if (events.length === 0 && places.length === 0) return null

  // Anchor günü etkinliklerden, yoksa bugün
  const anchor = events.length > 0 ? new Date(events[0].startsAt) : new Date()
  const dayStart = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate(), ...startTime.split(':').map(Number))

  const speedKmh = mode === 'driving' ? 30 : 5
  const travelMin = (a, b) => {
    if (!a || !b) return 0
    const dKm = haversineKm(a.lat, a.lng, b.lat, b.lng)
    return Math.round((dKm / speedKmh) * 60)
  }
  const distKm = (a, b) => a && b ? +haversineKm(a.lat, a.lng, b.lat, b.lng).toFixed(2) : 0

  const schedule = []
  let cursor = new Date(dayStart) // mevcut zaman
  let placeIdx = 0
  let prev = null // önceki durak

  const addStop = (item, scheduledStart, scheduledEnd) => {
    const tt = travelMin(prev, item)
    const dd = distKm(prev, item)
    schedule.push({
      ...item,
      scheduledStart: `${String(scheduledStart.getHours()).padStart(2,'0')}:${String(scheduledStart.getMinutes()).padStart(2,'0')}`,
      scheduledEnd:   `${String(scheduledEnd.getHours()).padStart(2,'0')}:${String(scheduledEnd.getMinutes()).padStart(2,'0')}`,
      travelTimeFromPrev: prev ? tt : 0,
      distanceFromPrev: prev ? dd : 0,
      dayNumber: 1,
    })
    prev = item
    cursor = new Date(scheduledEnd)
  }

  // Her event için: önce aralara fit edilebilen yerleri ekle, sonra event
  for (const event of events) {
    const evStart = new Date(event.startsAt)
    const evEnd = new Date(event.endsAt)

    // Bu event'ten önce yer fit et
    while (placeIdx < places.length) {
      const place = places[placeIdx]
      const visitMin = place.duration || 60
      const travelToPlace = travelMin(prev, place)
      const placeStart = new Date(cursor.getTime() + travelToPlace * 60000)
      const placeEnd = new Date(placeStart.getTime() + visitMin * 60000)
      const travelToEvent = travelMin(place, event)
      const arriveAtEvent = new Date(placeEnd.getTime() + travelToEvent * 60000)

      // Sığar mı?
      if (arriveAtEvent.getTime() > evStart.getTime()) break

      addStop(place, placeStart, placeEnd)
      placeIdx++
    }

    // Event'i ekle (sabit saatler)
    const tt = travelMin(prev, event)
    const dd = distKm(prev, event)
    schedule.push({
      ...event,
      scheduledStart: `${String(evStart.getHours()).padStart(2,'0')}:${String(evStart.getMinutes()).padStart(2,'0')}`,
      scheduledEnd:   `${String(evEnd.getHours()).padStart(2,'0')}:${String(evEnd.getMinutes()).padStart(2,'0')}`,
      travelTimeFromPrev: prev ? tt : 0,
      distanceFromPrev: prev ? dd : 0,
      dayNumber: 1,
    })
    prev = event
    cursor = new Date(evEnd)
  }

  // Son event'ten sonra (veya hiç event yoksa, baştan) kalan yerleri sığdır
  while (placeIdx < places.length) {
    const place = places[placeIdx]
    const visitMin = place.duration || 60
    const travelToPlace = travelMin(prev, place)
    const placeStart = new Date(cursor.getTime() + travelToPlace * 60000)
    const placeEnd = new Date(placeStart.getTime() + visitMin * 60000)

    // 24:00'ı geçmesin
    if (placeStart.getDate() !== dayStart.getDate() || placeEnd.getDate() !== dayStart.getDate()) {
      // Sınırı aşıyor — durdur
      break
    }

    addStop(place, placeStart, placeEnd)
    placeIdx++
  }

  // Toplamlar
  let totalTravelTime = 0, totalDistance = 0, totalDuration = 0
  let totalAdult = 0, totalStudent = 0, totalTourist = 0
  for (const s of schedule) {
    totalTravelTime += s.travelTimeFromPrev || 0
    totalDistance += s.distanceFromPrev || 0
    totalDuration += s.duration || 0
    if (s.price?.from) totalAdult += s.price.from
    if (s.price?.adult && typeof s.price.adult === 'number') totalAdult += s.price.adult
  }

  const day = {
    dayNumber: 1,
    stops: schedule,
    totalDuration,
    totalTravelTime,
    totalDistance: +totalDistance.toFixed(1),
    budget: { adult: totalAdult, student: totalStudent, tourist: totalTourist },
    geometry: null,
  }

  return {
    route: schedule,
    days: [day],
    totalDays: 1,
    totalPlaces: schedule.length,
    totalDuration,
    totalTravelTime,
    totalDistance: +totalDistance.toFixed(1),
    totalBudget: day.budget,
    geometry: null,
    mode,
    osrmUsed: false,
    droppedCount: likedItems.length - schedule.length,
    isMixedRoute: events.length > 0 && places.length > 0,
    isEventsRoute: events.length > 0 && places.length === 0,
  }
}

// Çok günlü rota: tripDates aralığında etkinlikleri kendi günlerine sabitler,
// yerleri günlere paylaştırır (round-robin), her gün için saat sırası kurar
function buildMultiDayRoute(likedItems, tripDates, startTime = '09:00', mode = 'walking') {
  if (!likedItems || likedItems.length === 0) return null
  if (!tripDates?.start || !tripDates?.days) return null

  const tripStart = new Date(tripDates.start)
  tripStart.setHours(0, 0, 0, 0)
  const dayCount = Math.max(1, tripDates.days)

  const events = likedItems.filter(i => i.startsAt)
  const places = likedItems
    .filter(i => !i.startsAt)
    .sort((a, b) => (b.rating || 0) - (a.rating || 0))

  // Etkinlikleri hangi güne düştüğüne göre grupla
  const eventsByDay = Array.from({ length: dayCount }, () => [])
  const dropped = []
  for (const ev of events) {
    const d = new Date(ev.startsAt)
    const dDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
    const diff = Math.floor((dDay - tripStart.getTime()) / (1000 * 60 * 60 * 24))
    if (diff < 0 || diff >= dayCount) {
      dropped.push(ev)
      continue
    }
    eventsByDay[diff].push(ev)
  }
  // Her gün için etkinlikleri saate göre sırala
  for (const arr of eventsByDay) {
    arr.sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))
  }

  // Yerleri günlere round-robin paylaştır
  const placesByDay = Array.from({ length: dayCount }, () => [])
  places.forEach((p, idx) => placesByDay[idx % dayCount].push(p))

  const speedKmh = mode === 'driving' ? 30 : 5
  const travelMin = (a, b) => {
    if (!a || !b) return 0
    const dKm = haversineKm(a.lat, a.lng, b.lat, b.lng)
    return Math.round((dKm / speedKmh) * 60)
  }
  const distKm = (a, b) => a && b ? +haversineKm(a.lat, a.lng, b.lat, b.lng).toFixed(2) : 0
  const hhmm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

  const days = []
  let allStops = []
  let totalDuration = 0, totalTravelTime = 0, totalDistance = 0, totalAdult = 0

  for (let dayIdx = 0; dayIdx < dayCount; dayIdx++) {
    const dayDate = new Date(tripStart)
    dayDate.setDate(tripStart.getDate() + dayIdx)
    const dayEvents = eventsByDay[dayIdx]
    const dayPlaces = placesByDay[dayIdx]

    const [sh, sm] = (startTime || '09:00').split(':').map(Number)
    const dayStart = new Date(dayDate)
    dayStart.setHours(sh, sm, 0, 0)

    const schedule = []
    let cursor = new Date(dayStart)
    let placeIdx = 0
    let prev = null

    const addPlace = (place, sStart, sEnd) => {
      const tt = travelMin(prev, place)
      const dd = distKm(prev, place)
      schedule.push({
        ...place,
        scheduledStart: hhmm(sStart),
        scheduledEnd: hhmm(sEnd),
        travelTimeFromPrev: prev ? tt : 0,
        distanceFromPrev: prev ? dd : 0,
        dayNumber: dayIdx + 1,
      })
      prev = place
      cursor = new Date(sEnd)
    }

    // Her etkinlik için: önce aralara fit edilebilen yerleri ekle, sonra etkinliği ekle
    for (const event of dayEvents) {
      const evStart = new Date(event.startsAt)
      const evEnd = new Date(event.endsAt)

      while (placeIdx < dayPlaces.length) {
        const place = dayPlaces[placeIdx]
        const visitMin = place.duration || 60
        const travelToPlace = travelMin(prev, place)
        const placeStart = new Date(cursor.getTime() + travelToPlace * 60000)
        const placeEnd = new Date(placeStart.getTime() + visitMin * 60000)
        const travelToEvent = travelMin(place, event)
        const arriveAtEvent = new Date(placeEnd.getTime() + travelToEvent * 60000)
        if (arriveAtEvent.getTime() > evStart.getTime()) break
        addPlace(place, placeStart, placeEnd)
        placeIdx++
      }

      const tt = travelMin(prev, event)
      const dd = distKm(prev, event)
      schedule.push({
        ...event,
        scheduledStart: hhmm(evStart),
        scheduledEnd: hhmm(evEnd),
        travelTimeFromPrev: prev ? tt : 0,
        distanceFromPrev: prev ? dd : 0,
        dayNumber: dayIdx + 1,
      })
      prev = event
      cursor = new Date(evEnd)
    }

    // Kalan yerleri gün sonuna kadar sığdır
    while (placeIdx < dayPlaces.length) {
      const place = dayPlaces[placeIdx]
      const visitMin = place.duration || 60
      const travelToPlace = travelMin(prev, place)
      const placeStart = new Date(cursor.getTime() + travelToPlace * 60000)
      const placeEnd = new Date(placeStart.getTime() + visitMin * 60000)
      // Gün dışına çıkmasın (24:00 sınırı)
      if (placeStart.getDate() !== dayStart.getDate() || placeEnd.getDate() !== dayStart.getDate()) break
      addPlace(place, placeStart, placeEnd)
      placeIdx++
    }

    // Sığmayanlar — sonraki güne aktar (en yakın boş güne)
    while (placeIdx < dayPlaces.length) {
      const overflow = dayPlaces[placeIdx]
      let target = -1
      for (let k = dayIdx + 1; k < dayCount; k++) {
        if (placesByDay[k].length < (placesByDay[dayIdx].length + 2)) { target = k; break }
      }
      if (target === -1) { dropped.push(overflow); placeIdx++; continue }
      placesByDay[target].push(overflow)
      placeIdx++
    }

    let dayTravelTime = 0, dayDistance = 0, dayDuration = 0, dayAdult = 0
    for (const s of schedule) {
      dayTravelTime += s.travelTimeFromPrev || 0
      dayDistance += s.distanceFromPrev || 0
      dayDuration += s.duration || 0
      if (s.price?.from) dayAdult += s.price.from
      if (s.price?.adult && typeof s.price.adult === 'number') dayAdult += s.price.adult
    }

    totalDuration += dayDuration
    totalTravelTime += dayTravelTime
    totalDistance += dayDistance
    totalAdult += dayAdult
    allStops = [...allStops, ...schedule]

    days.push({
      dayNumber: dayIdx + 1,
      dayDate: dayDate.toISOString(),
      stops: schedule,
      totalDuration: dayDuration,
      totalTravelTime: dayTravelTime,
      totalDistance: +dayDistance.toFixed(1),
      budget: { adult: dayAdult, student: 0, tourist: 0 },
      geometry: null,
    })
  }

  return {
    route: allStops,
    days,
    totalDays: dayCount,
    totalPlaces: allStops.length,
    totalDuration,
    totalTravelTime,
    totalDistance: +totalDistance.toFixed(1),
    totalBudget: { adult: totalAdult, student: 0, tourist: 0 },
    geometry: null,
    mode,
    osrmUsed: false,
    droppedCount: dropped.length,
    isMultiDayRoute: true,
    isMixedRoute: events.length > 0 && places.length > 0,
  }
}

// Etkinliklerden client-side rota oluştur (saat sırasına göre, haversine ile mesafe)
function buildEventsRoute(likedEvents, mode = 'walking') {
  if (!likedEvents || likedEvents.length === 0) return null

  // startsAt'a göre sırala
  const sorted = [...likedEvents].sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))

  const speedKmh = mode === 'driving' ? 30 : 5
  let totalTravelTime = 0
  let totalDistance = 0
  let totalDuration = 0
  let totalAdult = 0, totalStudent = 0, totalTourist = 0

  const stops = sorted.map((ev, i) => {
    const start = new Date(ev.startsAt)
    const end = new Date(ev.endsAt)
    const scheduledStart = `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`
    const scheduledEnd = `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`

    let travelTimeFromPrev = 0
    let distanceFromPrev = 0
    if (i > 0) {
      const prev = sorted[i - 1]
      distanceFromPrev = +haversineKm(prev.lat, prev.lng, ev.lat, ev.lng).toFixed(2)
      travelTimeFromPrev = Math.round((distanceFromPrev / speedKmh) * 60)
    }

    totalTravelTime += travelTimeFromPrev
    totalDistance += distanceFromPrev
    totalDuration += ev.duration || 0
    if (ev.price?.from) totalAdult += ev.price.from

    return {
      ...ev,
      scheduledStart,
      scheduledEnd,
      travelTimeFromPrev,
      distanceFromPrev,
      dayNumber: 1,
    }
  })

  const day = {
    dayNumber: 1,
    stops,
    totalDuration,
    totalTravelTime,
    totalDistance: +totalDistance.toFixed(1),
    budget: { adult: totalAdult, student: totalStudent, tourist: totalTourist },
    geometry: null,
  }

  return {
    route: stops,
    days: [day],
    totalDays: 1,
    totalPlaces: stops.length,
    totalDuration,
    totalTravelTime,
    totalDistance: +totalDistance.toFixed(1),
    totalBudget: day.budget,
    geometry: null,
    mode,
    osrmUsed: false,
    droppedCount: 0,
    isEventsRoute: true,
  }
}

export default function RouteView({
  city,
  likedPlaces,
  filters,
  mode: appMode = 'tour',
  tripDates = null,
  initialSavedRoute = null,
  onBack,
  onRestart,
}) {
  const [route, setRoute] = useState(initialSavedRoute?.routeData || null)
  const [loading, setLoading] = useState(!initialSavedRoute?.routeData)
  const [error, setError] = useState(null)
  const [expandedId, setExpandedId] = useState(null)
  const [showMobileMap, setShowMobileMap] = useState(false)
  const [fullscreenMap, setFullscreenMap] = useState(false)
  const [mode, setMode] = useState(initialSavedRoute?.mode || 'walking')
  const [activeDayIdx, setActiveDayIdx] = useState(0)
  const [showBudget, setShowBudget] = useState(false)
  const [saved, setSaved] = useState(Boolean(initialSavedRoute))
  const [completed, setCompleted] = useState(false)
  const [toastMsg, setToastMsg] = useState('')
  const [tileType, setTileType] = useState('streets')
  const [retryCount, setRetryCount] = useState(0)
  const [startLocation, setStartLocation] = useState(initialSavedRoute?.startLocation || null)
  const [locLoading, setLocLoading] = useState(false)
  const [maxBudgetInput, setMaxBudgetInput] = useState('')
  const [favVersion, setFavVersion] = useState(0)

  const showToast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(''), 2200)
  }

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      showToast('Tarayıcı konum erişimini desteklemiyor')
      return
    }
    setLocLoading(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setStartLocation({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          name: 'Mevcut Konumum',
        })
        setLocLoading(false)
        showToast('Başlangıç noktası: Mevcut konumun 📍')
      },
      () => {
        setLocLoading(false)
        showToast('Konum izni alınamadı')
      },
      { timeout: 8000 }
    )
  }

  useEffect(() => {
    if (initialSavedRoute?.routeData && retryCount === 0 && !startLocation && !maxBudgetInput) {
      setRoute(initialSavedRoute.routeData)
      setLoading(false)
      return
    }
    if (!likedPlaces || likedPlaces.length === 0) {
      if (initialSavedRoute?.routeData) {
        setRoute(initialSavedRoute.routeData)
      }
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)

    // Bugün modu — yer + etkinlik karışık client-side rota (sabit başlangıç saatli)
    if (appMode === 'today') {
      try {
        const built = buildMixedRoute(likedPlaces, filters.startTime || '09:00', mode)
        if (!built || built.route.length === 0) {
          setRoute({ route: [], days: [], totalDays: 0, totalPlaces: 0, totalDuration: 0, totalTravelTime: 0, totalDistance: 0, totalBudget: { adult: 0, student: 0, tourist: 0 }, geometry: null, mode, osrmUsed: false, droppedCount: 0, isEventsRoute: true })
        } else {
          setRoute(built)
        }
        setActiveDayIdx(0)
        setLoading(false)
      } catch (e) {
        setError('Karışık rota oluşturulamadı.')
        setLoading(false)
      }
      return
    }

    // Tarih aralığı seçildiyse ve etkinlik + yer karışık çok günlük plan varsa
    const hasEvents = likedPlaces.some((p) => p.type === 'event' || !!p.startsAt)
    if (tripDates && tripDates.days > 0 && hasEvents && !startLocation && !maxBudgetInput) {
      try {
        const built = buildMultiDayRoute(likedPlaces, tripDates, filters.startTime || '09:00', mode)
        if (!built || built.route.length === 0) {
          setRoute({
            route: [], days: built?.days || [], totalDays: tripDates.days, totalPlaces: 0,
            totalDuration: 0, totalTravelTime: 0, totalDistance: 0,
            totalBudget: { adult: 0, student: 0, tourist: 0 }, geometry: null,
            mode, osrmUsed: false, droppedCount: 0, isMultiDayRoute: true,
          })
        } else {
          setRoute(built)
        }
        setActiveDayIdx(0)
        setLoading(false)
      } catch (e) {
        setError('Rota oluşturulamadı.')
        setLoading(false)
      }
      return
    }

    // Klasik gezi modu — sunucu optimizasyonu (OSRM + 2-opt + başlangıç noktası + bütçe + seçilen gün sayısı)
    const desiredDays = tripDates?.days ? Math.min(Math.max(tripDates.days, 1), 14) : 3
    fetch('/api/route/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        likedPlaceIds: likedPlaces.map(p => p.id),
        startTime: filters.startTime || '09:00',
        maxHours: filters.maxHours || 8,
        mode,
        maxDays: desiredDays,
        startLocation,
        maxBudget: maxBudgetInput !== '' ? Number(maxBudgetInput) : null,
      }),
    })
      .then(res => {
        if (!res.ok) throw new Error('API hatası')
        return res.json()
      })
      .then(data => { setRoute(data); setActiveDayIdx(0); setLoading(false) })
      .catch(() => { setError('Rota oluşturulurken bir hata oluştu.'); setLoading(false) })
  }, [likedPlaces, filters, mode, appMode, tripDates, retryCount, startLocation, maxBudgetInput, initialSavedRoute])

  const activeDay = useMemo(() => {
    if (!route?.days || route.days.length === 0) return null
    return route.days[activeDayIdx] || route.days[0]
  }, [route, activeDayIdx])

  const stops = activeDay?.stops || route?.route || []
  const heroImage = stops[0]?.image || city?.image
  const totalStops = activeDay ? activeDay.stops.length : route?.totalPlaces || 0
  const totalTimeMin = activeDay
    ? activeDay.totalDuration + (activeDay.totalTravelTime || 0)
    : (route?.totalDuration || 0) + (route?.totalTravelTime || 0)
  const totalDistance = activeDay ? activeDay.totalDistance : route?.totalDistance || 0

  const timeWarning = useMemo(() => {
    if (!route || !activeDay) return null
    const dayMin = activeDay.totalDuration + (activeDay.totalTravelTime || 0)
    if (dayMin > 660) return { level: 'danger', text: `Bu gün yaklaşık ${Math.round(dayMin / 60)} saat sürüyor — çok yoğun.` }
    if (dayMin > 480) return { level: 'warn', text: `Dikkat: Bu gün yoğun (${Math.round(dayMin / 60)} saat). Dinlenmeyi unutma!` }
    return null
  }, [route, activeDay])

  const modeWarning = useMemo(() => {
    if (!route || !activeDay || mode !== 'walking') return null
    if (activeDay.totalDistance > 12) {
      return `Bu günde toplam ${activeDay.totalDistance} km mesafe var. Araba modu daha mantıklı olabilir.`
    }
    return null
  }, [route, activeDay, mode])

  const handleShare = async () => {
    const mapsUrl = activeDay?.googleMapsUrl || buildGoogleMapsDirectionsUrl(stops, mode, startLocation) || window.location.href
    const text = `${city?.name || 'Rota'} — ${totalStops} durak, ${fmtShort(totalTimeMin)}`
    if (navigator.share) {
      try { await navigator.share({ title: text, url: mapsUrl }) } catch {}
    } else {
      try { await navigator.clipboard.writeText(`${text} ${mapsUrl}`); showToast('Google Maps rota bağlantısı kopyalandı ✓') } catch {}
    }
  }

  const handleSaveRoute = () => {
    if (!route) return
    saveRouteRecord({
      id: initialSavedRoute?.id || `route-${city?.id || 'tr'}-${Date.now()}`,
      title: `${city?.name || 'Türkiye'} ${route.totalDays > 1 ? `${route.totalDays} Günlük` : 'Günlük'} Rota`,
      cityId: city?.id || '',
      cityName: city?.name || '',
      cityImage: city?.image || stops[0]?.image || '',
      mode,
      tripDates,
      startLocation,
      totalDays: route.totalDays || 1,
      totalPlaces: route.totalPlaces || stops.length,
      totalDistance: route.totalDistance || totalDistance,
      totalDuration: route.totalDuration || totalTimeMin,
      googleMapsUrl: activeDay?.googleMapsUrl || buildGoogleMapsDirectionsUrl(stops, mode, startLocation),
      likedPlaces,
      routeData: route,
    })
    setSaved(true)
    showToast('Rota "Rotalarım" listesine kaydedildi ✓')
  }

  const handleCompleteTrip = () => {
    if (!route) return
    markTripCompleted({
      id: initialSavedRoute?.id || `trip-${city?.id || 'tr'}-${Date.now()}`,
      title: `${city?.name || 'Türkiye'} Gezisi`,
      cityId: city?.id || '',
      cityName: city?.name || '',
      totalPlaces: route.totalPlaces || stops.length,
      totalDistance: route.totalDistance || totalDistance,
      totalDays: route.totalDays || 1,
    })
    setCompleted(true)
    showToast('Tebrikler! Gezi profiline tamamlandı olarak eklendi 🎉')
  }

  if (loading) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-4 bg-luxury">
        <div className="w-10 h-10 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
        <p className="text-white/60 text-sm">Rotanız hazırlanıyor...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="h-full flex flex-col items-center justify-center px-6 text-center bg-luxury">
        <div className="text-5xl mb-4">⚠️</div>
        <h3 className="text-lg font-bold text-white mb-2">Bir hata oluştu</h3>
        <p className="text-white/60 text-sm mb-6">{error}</p>
        <div className="flex gap-3">
          <button onClick={onBack} className="bg-white/[0.06] border border-white/10 text-white font-medium px-6 py-2.5 rounded-2xl">Geri Dön</button>
          <button onClick={() => setRetryCount(c => c + 1)} className="bg-purple-500 text-white font-medium px-6 py-2.5 rounded-2xl">Tekrar Dene</button>
        </div>
      </div>
    )
  }

  if (!route || route.route.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center px-6 text-center bg-luxury">
        <div className="text-5xl mb-4">😕</div>
        <h3 className="text-lg font-bold text-white mb-2">Rota oluşturulamadı</h3>
        <p className="text-white/60 text-sm mb-6">Daha fazla yer beğenmeyi veya gezi süresini artırmayı dene.</p>
        <button onClick={onBack} className="bg-purple-500 text-white font-medium px-6 py-2.5 rounded-2xl">Geri Dön</button>
      </div>
    )
  }

  const fmt = (min) => {
    const h = Math.floor(min / 60)
    const m = min % 60
    return h > 0 ? `${h}sa ${m}dk` : `${m}dk`
  }

  const getPrice = (p) => {
    if (!p.price) return 'Ücretsiz'
    if (typeof p.price === 'object') {
      // Etkinlik fiyatı: { from, isFree, currency }
      if (p.price.isFree) return 'Ücretsiz'
      if (p.price.from != null) return `${p.price.from} ${p.price.currency === 'TRY' ? 'TL' : (p.price.currency || 'TL')}`
      // Yer fiyatı: { adult, student, tourist }
      if (p.price.adult != null) return p.price.adult
    }
    return p.price
  }

  const mapPanel = (
    <div className="relative w-full h-full rounded-2xl overflow-hidden border border-white/10 bg-[#0b1020]">
      <RouteMap
        stops={stops}
        geometry={activeDay?.geometry || route.geometry}
        mode={mode}
        tileType={tileType}
      />

      {/* Harita / Uydu toggle */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1000] bg-black/55 backdrop-blur-md border border-white/15 rounded-full p-1 flex shadow-xl">
        <button
          onClick={() => setTileType('streets')}
          className={`px-4 py-1.5 rounded-full text-[11px] font-semibold transition ${
            tileType === 'streets' ? 'bg-white text-black' : 'text-white/80'
          }`}
        >
          Harita
        </button>
        <button
          onClick={() => setTileType('satellite')}
          className={`px-4 py-1.5 rounded-full text-[11px] font-semibold transition ${
            tileType === 'satellite' ? 'bg-white text-black' : 'text-white/80'
          }`}
        >
          Uydu
        </button>
      </div>

      {/* Tam ekran */}
      <button
        onClick={() => setFullscreenMap(true)}
        className="absolute top-3 right-3 bg-black/55 backdrop-blur-md text-white/90 w-9 h-9 rounded-full flex items-center justify-center z-[1000] border border-white/15"
        title="Tam ekran"
      >
        <IconExpand className="w-4 h-4" />
      </button>

      {/* Google Maps */}
      <button
        onClick={() => openFullRoute(stops, mode, activeDayIdx === 0 ? startLocation : null)}
        className="absolute bottom-3 right-3 bg-purple-500 text-white text-[11px] font-semibold px-3 py-2 rounded-xl shadow-xl z-[1000] flex items-center gap-1.5"
      >
        <IconPin className="w-3.5 h-3.5" />
        Google Maps
      </button>

      {/* Tebrik kartı */}
      <div className="absolute bottom-3 left-3 right-32 z-[1000]">
        <div className="bg-black/65 backdrop-blur-lg border border-emerald-400/30 rounded-xl p-2.5 flex items-start gap-2 shadow-xl">
          <div className="w-6 h-6 rounded-full bg-emerald-500/30 border border-emerald-400/50 flex items-center justify-center flex-shrink-0">
            <span className="text-emerald-300 text-[11px]">✓</span>
          </div>
          <div>
            <p className="text-emerald-300 font-semibold text-[11px]">Harika seçim!</p>
            <p className="text-white/70 text-[10px] mt-0.5 leading-snug">
              {totalStops} durakla {fmtShort(totalTimeMin)} keyifli bir gün seni bekliyor 🎉
            </p>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <div className="h-full flex flex-col bg-[#0b1020] text-white overflow-hidden">

      {/* ═══ ÜST BAR (kompakt) ═══ */}
      <div className="flex-shrink-0 px-4 pt-4 pb-3 flex items-start gap-3">
        <button
          onClick={onBack}
          className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 text-white flex items-center justify-center hover:bg-white/10 active:scale-95 transition flex-shrink-0"
          aria-label="Geri"
        >
          <IconBack className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] text-white/60 font-medium">
            {city?.name || 'Şehir'} · {route.isMultiDayRoute ? `${route.totalDays} Günlük Tatil` : (appMode === 'today' ? (route.isMixedRoute ? 'Etkinlik + Rota' : 'Etkinlik Planı') : `${route.totalDays} Günlük Keşif`)}
          </p>
          <h1 className="text-[22px] font-bold leading-tight">
            {route.isMultiDayRoute
              ? `Tatil Planın`
              : (appMode === 'today'
                  ? (route.isMixedRoute ? 'Bugünkü Planın' : 'Bu Akşam Rotam')
                  : 'Bugünün Rotası')}
          </h1>
          <p className="text-[11px] text-white/50 mt-0.5">
            {route.isMultiDayRoute
              ? (tripDates ? `${formatTripRangeShort(tripDates)} · ${route.totalPlaces} durak ✨` : `${route.totalPlaces} durak ${route.totalDays} güne yayıldı ✨`)
              : (appMode === 'today'
                  ? (route.isMixedRoute
                      ? `${totalStops} durak · etkinlikler saatlerine sabitlendi 🎟️`
                      : `${totalStops} etkinlik saatlerine göre dizildi 🎟️`)
                  : 'Senin için en mantıklı sırayla hazırlandı ✨')}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={handleShare}
            className="px-3 h-9 rounded-xl bg-white/5 border border-white/10 text-white flex items-center gap-1.5 hover:bg-white/10 active:scale-95 transition text-[12px] font-medium"
          >
            <IconShare className="w-4 h-4" />
            <span className="hidden sm:inline">Paylaş</span>
          </button>
          <button
            onClick={handleSaveRoute}
            className={`w-9 h-9 rounded-xl border flex items-center justify-center active:scale-95 transition ${
              saved ? 'bg-amber-500/20 border-amber-400/50 text-amber-300' : 'bg-white/5 border-white/10 text-white hover:bg-white/10'
            }`}
            aria-label="Rotayı Kaydet"
            title="Rotayı Kaydet"
          >
            <IconBookmark className="w-4 h-4" style={saved ? { fill: 'currentColor' } : undefined} />
          </button>
        </div>
      </div>

      {/* ═══ STAT KARTLARI (3 yatay) ═══ */}
      <div className="flex-shrink-0 px-4 pb-2 grid grid-cols-3 gap-2">
        <StatCard icon={<IconPin className="w-4 h-4" />} accent="purple" label="Durak" value={totalStops} sub="Mekan" />
        <StatCard icon={<IconClock className="w-4 h-4" />} accent="emerald" label="Toplam Süre" value={fmtShort(totalTimeMin)} sub={mode === 'driving' ? 'Arabayla' : 'Yürüyerek'} />
        <StatCard icon={<IconWalk className="w-4 h-4" />} accent="amber" label="Toplam Mesafe" value={`${totalDistance} km`} sub="Ortalama" />
      </div>

      {/* ═══ GÜN SEKMELERİ + MOD ═══ */}
      <div className="flex-shrink-0 px-4 py-2 flex items-center gap-2 flex-wrap">
          {route.totalDays > 1 && (
            <div className="flex gap-1.5 overflow-x-auto scrollbar-none">
              {route.days.map((d, idx) => {
                const dateLabel = d.dayDate
                  ? new Date(d.dayDate).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
                  : null
                const stopCount = d.stops?.length || 0
                return (
                  <button
                    key={d.dayNumber}
                    onClick={() => setActiveDayIdx(idx)}
                    className={`flex-shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition border flex items-center gap-1.5 ${
                      activeDayIdx === idx
                        ? 'bg-purple-500 text-white border-purple-400 shadow-md shadow-purple-500/30'
                        : 'bg-white/5 text-white/60 border-white/10'
                    }`}
                  >
                    <span>Gün {d.dayNumber}</span>
                    {dateLabel && <span className="opacity-70">· {dateLabel}</span>}
                    {stopCount > 0 && (
                      <span className={`text-[9px] px-1.5 rounded-full ${
                        activeDayIdx === idx ? 'bg-white/25' : 'bg-white/10'
                      }`}>{stopCount}</span>
                    )}
                  </button>
                )
              })}
            </div>
          )}
          <div className="flex bg-white/5 rounded-lg p-0.5 border border-white/10 ml-auto">
            <button
              onClick={() => setMode('walking')}
              className={`px-3 py-1 rounded-md text-[11px] font-semibold transition ${
                mode === 'walking' ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-md shadow-purple-500/30' : 'opacity-60'
              }`}
            >
              🚶 Yürüyerek
            </button>
            <button
              onClick={() => setMode('driving')}
              className={`px-3 py-1 rounded-md text-[11px] font-semibold transition ${
                mode === 'driving' ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white shadow-md shadow-blue-500/30' : 'opacity-60'
              }`}
            >
              🚗 Arabayla
            </button>
          </div>
      </div>

      {/* ═══ AKILLI PLAN KONTROLLERİ (Başlangıç noktası + Bütçe limiti) ═══ */}
      <div className="flex-shrink-0 px-4 pb-2 flex items-center gap-2 flex-wrap">
        <button
          onClick={startLocation ? () => setStartLocation(null) : handleUseMyLocation}
          disabled={locLoading}
          className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition flex items-center gap-1.5 ${
            startLocation
              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
              : 'bg-white/[0.04] border-white/10 text-white/75 hover:bg-white/[0.08]'
          }`}
        >
          <span>📍</span>
          {locLoading
            ? 'Konum alınıyor...'
            : startLocation
            ? `${startLocation.name} (Sıfırla)`
            : 'Başlangıç: Konumum'}
        </button>

        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/[0.04] border border-white/10">
          <span className="text-[11px] text-white/55">💰 Bütçe:</span>
          <input
            type="number"
            min="0"
            step="50"
            value={maxBudgetInput}
            onChange={(e) => setMaxBudgetInput(e.target.value)}
            placeholder="Limitsiz"
            className="w-20 bg-transparent text-[11px] text-white placeholder-white/35 outline-none"
          />
          <span className="text-[10px] text-white/45">TL</span>
        </div>

        {route?.budgetFilteredOut > 0 && (
          <span className="text-[10px] text-amber-300 bg-amber-500/10 border border-amber-400/25 px-2 py-1 rounded-lg">
            Bütçe nedeniyle {route.budgetFilteredOut} durak filtrelendi
          </span>
        )}
      </div>

      {/* ═══ İKİ-SÜTUN ANA İÇERİK ═══ */}
      <div className="flex-1 min-h-0 flex gap-3 px-4 pb-2 overflow-hidden">

        {/* SOL: Timeline (kaydırılabilir) */}
        <div className="flex-1 min-w-0 overflow-y-auto overscroll-contain pr-1" style={{ WebkitOverflowScrolling: 'touch' }}>

          {/* Mobilde harita aç/kapa butonu */}
          <div className="lg:hidden mb-3">
            <button
              onClick={() => setShowMobileMap(v => !v)}
              className="w-full py-2 text-[12px] text-purple-300 bg-purple-500/10 border border-purple-400/20 rounded-xl flex items-center justify-center gap-1.5"
            >
              🗺️ {showMobileMap ? 'Haritayı Gizle' : 'Haritayı Göster'}
            </button>
            {showMobileMap && (
              <div className="mt-2 rounded-2xl overflow-hidden" style={{ height: 220 }}>
                {mapPanel}
              </div>
            )}
          </div>

          {/* Uyarılar */}
          {modeWarning && (
            <div className="mb-3 p-3 rounded-2xl border bg-amber-500/10 border-amber-400/20">
              <div className="flex gap-2.5 items-start">
                <span className="text-base flex-shrink-0">🚗</span>
                <div className="flex-1">
                  <p className="text-[11px] leading-relaxed font-medium text-amber-200">{modeWarning}</p>
                  <button
                    onClick={() => setMode('driving')}
                    className="mt-1.5 text-[10px] font-semibold text-amber-300 underline"
                  >
                    Araba moduna geç
                  </button>
                </div>
              </div>
            </div>
          )}
          {timeWarning && (
            <div className={`mb-3 p-3 rounded-2xl border ${
              timeWarning.level === 'danger' ? 'bg-red-500/10 border-red-400/20' : 'bg-amber-500/10 border-amber-400/20'
            }`}>
              <div className="flex gap-2.5 items-start">
                <span className="text-base flex-shrink-0">{timeWarning.level === 'danger' ? '⏰' : '⚡'}</span>
                <p className={`text-[11px] leading-relaxed font-medium ${
                  timeWarning.level === 'danger' ? 'text-red-200' : 'text-amber-200'
                }`}>{timeWarning.text}</p>
              </div>
            </div>
          )}

          {/* Bütçe kartı */}
          {activeDay && (activeDay.budget.adult > 0 || activeDay.budget.student > 0) && (
            <div className="mb-3">
              <button
                onClick={() => setShowBudget(!showBudget)}
                className="w-full bg-white/[0.04] border border-white/10 rounded-2xl p-3 flex items-center justify-between hover:border-amber-400/30 transition"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-base">💰</span>
                  <div className="text-left">
                    <p className="text-[10px] text-white/50">
                      {route.totalDays > 1 ? `Gün ${activeDay.dayNumber} Bütçesi` : 'Gezi Bütçesi'}
                    </p>
                    <p className="text-[13px] font-bold text-white">{activeDay.budget.adult} TL</p>
                  </div>
                </div>
                <IconChevronDown className={`w-4 h-4 text-white/40 transition-transform ${showBudget ? 'rotate-180' : ''}`} />
              </button>
              {showBudget && (
                <div className="mt-2 bg-white/[0.03] border border-white/10 rounded-2xl p-3 animate-fade-in-up">
                  <div className="grid grid-cols-3 gap-2">
                    <div className="text-center py-2 bg-white/[0.04] rounded-lg">
                      <p className="text-[9px] text-white/40 mb-0.5">🎓 Öğrenci</p>
                      <p className="text-[13px] font-bold text-emerald-300">{activeDay.budget.student} TL</p>
                    </div>
                    <div className="text-center py-2 bg-white/[0.04] rounded-lg">
                      <p className="text-[9px] text-white/40 mb-0.5">🧑 Tam</p>
                      <p className="text-[13px] font-bold text-purple-300">{activeDay.budget.adult} TL</p>
                    </div>
                    <div className="text-center py-2 bg-white/[0.04] rounded-lg">
                      <p className="text-[9px] text-white/40 mb-0.5">✈️ Turist</p>
                      <p className="text-[13px] font-bold text-pink-300">{activeDay.budget.tourist} TL</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TIMELINE — kompakt yatay kartlar (referansa uygun) */}
          {stops.map((place, i) => {
            const c = colorFor(i)
            const isExpanded = expandedId === place.id
            const isLast = i === stops.length - 1

            return (
              <div key={place.id} className="animate-fade-in-up" style={{ animationDelay: `${i * 0.05}s`, animationFillMode: 'both' }}>
                <div className="flex gap-3">
                  {/* Saat + nokta + çizgi */}
                  <div className="w-[44px] flex-shrink-0 flex flex-col items-center pt-2">
                    <span className="text-[10px] font-bold tabular-nums" style={{ color: c.hex }}>
                      {place.scheduledStart}
                    </span>
                    <div
                      className="w-3 h-3 rounded-full mt-1.5"
                      style={{
                        background: c.hex,
                        boxShadow: `0 0 0 3px rgba(255,255,255,0.05), 0 0 12px ${c.glow}`
                      }}
                    />
                    {!isLast && (
                      <div
                        className="w-[2px] flex-1 mt-1.5 min-h-[60px]"
                        style={{
                          background: `repeating-linear-gradient(180deg, ${c.glow} 0 4px, transparent 4px 8px)`
                        }}
                      />
                    )}
                  </div>

                  {/* Kart */}
                  <div className="flex-1 min-w-0 mb-3">
                    <div
                      onClick={() => setExpandedId(isExpanded ? null : place.id)}
                      className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl overflow-hidden hover:bg-white/[0.07] transition cursor-pointer"
                      style={isExpanded ? { boxShadow: `0 12px 32px -12px ${c.glow}`, borderColor: c.soft } : undefined}
                    >
                      <div className="flex gap-3 p-2.5">
                        {/* Sol fotoğraf */}
                        <div className="relative w-[88px] h-[88px] rounded-xl overflow-hidden flex-shrink-0">
                          <img
                            src={place.image}
                            alt={place.name}
                            className="w-full h-full object-cover"
                            onError={(e) => { e.target.style.display = 'none' }}
                          />
                          {/* Sol-üstte numara rozeti (referansa uygun) */}
                          <div
                            className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold text-white"
                            style={{ background: c.hex, boxShadow: `0 2px 8px ${c.glow}` }}
                          >
                            {i + 1}
                          </div>
                        </div>

                        {/* İçerik */}
                        <div className="flex-1 min-w-0 py-0.5">
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <div className="min-w-0 flex-1">
                              {(() => {
                                const slot = getTimeSlotLabel(place.scheduledStart)
                                return slot ? (
                                  <span className={`inline-block text-[9px] font-bold px-1.5 py-0.5 rounded-md border mb-1 ${slot.color}`}>
                                    {slot.label}
                                  </span>
                                ) : null
                              })()}
                              <h3 className="text-white font-semibold text-[15px] leading-tight truncate">{place.name}</h3>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                toggleFavoritePlace({ ...place, cityName: city?.name || '' })
                                setFavVersion((v) => v + 1)
                                showToast(isPlaceFavorited(place.id) ? 'Favorilere eklendi ♥' : 'Favorilerden çıkarıldı')
                              }}
                              className={`flex-shrink-0 transition ${
                                (favVersion >= 0 && isPlaceFavorited(place.id))
                                  ? 'text-pink-400'
                                  : 'text-white/40 hover:text-pink-300'
                              }`}
                              aria-label="Favori"
                            >
                              {isPlaceFavorited(place.id)
                                ? <IconHeartFilled className="w-4 h-4" />
                                : <IconHeart className="w-4 h-4" />}
                            </button>
                          </div>

                          <div className="flex items-center gap-2 text-[11px] text-white/60 mb-1">
                            <span className="flex items-center gap-1">
                              <IconClock className="w-3 h-3" />
                              {fmt(place.duration)}
                            </span>
                            {place.tags?.[0] && (
                              <span
                                className="text-[9px] font-semibold px-2 py-0.5 rounded-full capitalize"
                                style={{ background: c.tint, color: c.hex, border: `1px solid ${c.soft}` }}
                              >
                                {place.tags[0]}
                              </span>
                            )}
                            {place.rating && (
                              <span className="ml-auto flex items-center gap-0.5">
                                <IconStar className="w-3 h-3 text-amber-400" />
                                <span className="text-white/80 font-semibold">{place.rating}</span>
                              </span>
                            )}
                          </div>

                          <p className="text-[11px] text-white/65 leading-snug line-clamp-2">
                            {place.description}
                          </p>
                        </div>
                      </div>

                      {/* Uyarı */}
                      {(place.isClosedOnArrival || place.wouldMissClose) && (
                        <div className="px-3 pb-2.5">
                          <p className="text-[10px] text-red-300 bg-red-500/10 border border-red-400/20 rounded-lg px-2 py-1.5">
                            ⚠️ {place.isClosedOnArrival ? 'Varış saatinde kapalı olabilir' : 'Kapanışa yetişemeyebilirsin'}
                          </p>
                        </div>
                      )}

                      {/* Genişletilmiş detay */}
                      {isExpanded && (
                        <div className="px-3 pb-3 pt-1 space-y-2 animate-fade-in-up border-t border-white/10">
                          {place.visitTip && (
                            <div className="rounded-xl p-2.5 border mt-2" style={{ background: c.tint, borderColor: c.soft }}>
                              <p className="text-[11px]" style={{ color: c.hex }}>💡 {place.visitTip}</p>
                            </div>
                          )}
                          {place.story && <p className="text-[10px] text-white/50 leading-relaxed">{place.story}</p>}
                          {place.price && typeof place.price === 'object' && (
                            <div className="grid grid-cols-3 divide-x divide-white/10 bg-white/[0.04] rounded-lg overflow-hidden">
                              <div className="text-center py-2">
                                <p className="text-[9px] text-white/40">🎓 Öğrenci</p>
                                <p className="text-[10px] text-white/85 font-medium">{place.price.student}</p>
                              </div>
                              <div className="text-center py-2">
                                <p className="text-[9px] text-white/40">🧑 Tam</p>
                                <p className="text-[10px] text-white/85 font-medium">{place.price.adult}</p>
                              </div>
                              <div className="text-center py-2">
                                <p className="text-[9px] text-white/40">✈️ Turist</p>
                                <p className="text-[10px] text-white/85 font-medium">{place.price.tourist}</p>
                              </div>
                            </div>
                          )}
                          <button
                            onClick={(e) => { e.stopPropagation(); navigateTo(place.lat, place.lng, mode) }}
                            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl border"
                            style={{ background: c.tint, borderColor: c.soft, color: c.hex }}
                          >
                            <IconPin className="w-3.5 h-3.5" />
                            <span className="text-[12px] font-semibold">Google Maps ile Git</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Yürüme/sürüş segmenti */}
                    {!isLast && (
                      <div className="flex items-center gap-2 mt-1.5 pl-1">
                        <IconWalk className="w-3.5 h-3.5 text-white/40" />
                        <span className="text-[10px] text-white/50">
                          {mode === 'driving' ? 'Sürüş' : 'Yürüme'} {stops[i + 1].travelTimeFromPrev || '~'} dk
                          {stops[i + 1].distanceFromPrev > 0 && ` (${stops[i + 1].distanceFromPrev > 1 ? stops[i + 1].distanceFromPrev + ' km' : Math.round(stops[i + 1].distanceFromPrev * 1000) + ' m'})`}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })}

          {/* Bitiş kartı */}
          <div className="flex gap-3 mt-1">
            <div className="w-[44px] flex flex-col items-center pt-1 flex-shrink-0">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-500/40">
                <span className="text-base">🏁</span>
              </div>
            </div>
            <div className="flex-1 rounded-2xl border border-emerald-400/20 p-3 mb-2 flex items-center justify-between gap-2"
                 style={{ background: 'linear-gradient(180deg, rgba(16,185,129,0.12) 0%, rgba(16,185,129,0.04) 100%)' }}>
              <div>
                <p className="text-emerald-300 font-semibold text-[13px]">
                  {route.totalDays > 1 ? `Gün ${activeDay?.dayNumber} Tamamlandı! 🎉` : 'Gezi Planı Hazır! 🎉'}
                </p>
                <p className="text-white/55 text-[10px] mt-0.5">
                  {totalStops} durak · {fmt(activeDay ? activeDay.totalDuration : route.totalDuration)} · {totalDistance} km
                </p>
              </div>
              <button
                onClick={handleCompleteTrip}
                disabled={completed}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition flex-shrink-0 ${
                  completed
                    ? 'bg-emerald-500/25 border-emerald-400/40 text-emerald-200'
                    : 'bg-white/10 border-white/15 text-white hover:bg-emerald-500/20'
                }`}
              >
                {completed ? '✓ Tamamlandı' : 'Tamamladım'}
              </button>
            </div>
          </div>

          {route.totalDays > 1 && activeDayIdx < route.days.length - 1 && (
            <button
              onClick={() => setActiveDayIdx(activeDayIdx + 1)}
              className="mt-2 w-full py-2.5 bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/25 rounded-xl text-[12px] text-purple-200 font-semibold flex items-center justify-center gap-2"
            >
              Gün {activeDay?.dayNumber + 1}'e Geç
              <IconChevronRight className="w-4 h-4" />
            </button>
          )}

          <div className="h-2" />
        </div>

        {/* SAĞ: Sabit harita (sadece geniş ekranda) */}
        <div className="hidden lg:block w-[44%] max-w-[520px] flex-shrink-0">
          {mapPanel}
        </div>
      </div>

      {/* ═══ ALT AKSİYON BARI (normal akışta — scroll'u engellemez) ═══ */}
      <div className="flex-shrink-0 px-4 pt-2 pb-4 flex gap-2 border-t border-white/[0.06] bg-[#0b1020]">
        <button
          onClick={() => openFullRoute(stops, mode, activeDayIdx === 0 ? startLocation : null)}
          className="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-purple-500 via-pink-500 to-blue-500 text-white font-semibold text-[14px] sm:text-[15px] shadow-lg shadow-purple-500/40 hover:scale-[1.01] active:scale-95 transition flex items-center justify-center gap-2"
        >
          <IconPlay className="w-4 h-4" />
          Google Maps’te Başlat
        </button>
        <button
          onClick={onBack}
          className="px-4 h-[52px] rounded-2xl bg-white/5 border border-white/10 text-white flex items-center gap-1.5 hover:bg-white/10 active:scale-95 transition text-[12px] font-medium"
        >
          <IconEdit className="w-4 h-4" />
          <span className="hidden sm:inline">Düzenle</span>
        </button>
        <button
          onClick={handleSaveRoute}
          className={`px-4 h-[52px] rounded-2xl border flex items-center gap-1.5 active:scale-95 transition text-[12px] font-medium ${
            saved ? 'bg-amber-500/20 border-amber-400/50 text-amber-300' : 'bg-white/5 border-white/10 text-white hover:bg-white/10'
          }`}
        >
          <IconBookmark className="w-4 h-4" style={saved ? { fill: 'currentColor' } : undefined} />
          {saved ? 'Kaydedildi' : 'Kaydet'}
        </button>
      </div>

      {/* Toast */}
      {toastMsg && (
        <div className="fixed left-1/2 bottom-28 -translate-x-1/2 px-4 py-2 bg-[#161229]/95 backdrop-blur-md border border-purple-400/35 text-white text-[12px] rounded-full shadow-2xl animate-toast-in z-[3000] whitespace-nowrap">
          {toastMsg}
        </div>
      )}

      {/* ═══ TAM EKRAN HARİTA MODAL ═══ */}
      {fullscreenMap && (
        <div className="fixed inset-0 bg-[#0A0E1A] z-[2000] flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
            <div>
              <h3 className="text-sm font-bold text-white">
                {city?.name} {route.totalDays > 1 ? `· Gün ${activeDay?.dayNumber}` : 'Rotası'}
              </h3>
              <p className="text-[10px] text-white/50">
                {totalStops} durak · {fmt(activeDay ? activeDay.totalTravelTime : (route.totalTravelTime || 0))} {mode === 'driving' ? '🚗' : '🚶'} · {totalDistance} km
              </p>
            </div>
            <button
              onClick={() => setFullscreenMap(false)}
              className="bg-white/[0.06] border border-white/10 text-white w-9 h-9 rounded-full flex items-center justify-center"
            >
              <IconClose className="w-5 h-5" />
            </button>
          </div>
          {route.totalDays > 1 && (
            <div className="px-3 py-2 border-b border-white/[0.06] flex gap-2 overflow-x-auto">
              {route.days.map((d, idx) => (
                <button
                  key={d.dayNumber}
                  onClick={() => setActiveDayIdx(idx)}
                  className={`flex-shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-semibold ${
                    activeDayIdx === idx ? 'bg-purple-500 text-white' : 'bg-white/[0.04] text-white/60'
                  }`}
                >
                  Gün {d.dayNumber}
                </button>
              ))}
            </div>
          )}
          <div className="flex-1 relative">
            <RouteMap stops={stops} geometry={activeDay?.geometry || route.geometry} mode={mode} />
            <button
              onClick={() => openFullRoute(stops, mode, activeDayIdx === 0 ? startLocation : null)}
              className="absolute bottom-4 right-4 bg-purple-500 text-white text-[12px] font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 z-[1000]"
            >
              <IconPin className="w-4 h-4" />
              Google Maps'te Aç
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, accent = 'text-white' }) {
  return (
    <div className="text-center px-2 min-w-[58px]">
      <p className={`text-sm font-bold tabular-nums whitespace-nowrap ${accent}`}>{value}</p>
      <p className="text-[10px] opacity-60 mt-0.5">{label}</p>
    </div>
  )
}

const ACCENTS = {
  purple:  { bg: 'bg-purple-500/15',  border: 'border-purple-400/25',  text: 'text-purple-300'  },
  emerald: { bg: 'bg-emerald-500/15', border: 'border-emerald-400/25', text: 'text-emerald-300' },
  amber:   { bg: 'bg-amber-500/15',   border: 'border-amber-400/25',   text: 'text-amber-300'   },
}

function StatCard({ icon, accent = 'purple', label, value, sub }) {
  const a = ACCENTS[accent] || ACCENTS.purple
  return (
    <div className="bg-white/[0.04] border border-white/10 rounded-2xl px-3 py-2.5 flex items-center gap-2.5 min-w-0">
      <div className={`w-9 h-9 rounded-xl ${a.bg} border ${a.border} ${a.text} flex items-center justify-center flex-shrink-0`}>
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] text-white/50 leading-none">{label}</p>
        <p className="text-white font-bold text-[15px] leading-tight mt-0.5 truncate">{value}</p>
        {sub && <p className="text-[9px] text-white/40 leading-none mt-0.5">{sub}</p>}
      </div>
    </div>
  )
}
