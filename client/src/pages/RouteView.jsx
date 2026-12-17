import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  buildMultiStopRouteUrl,
  buildSingleDirectionUrl,
  openInGoogleMaps,
} from '../lib/maps'
import {
  saveRouteItem,
  getSavedPlaces,
  toggleSavedPlace,
  addPlacesToPool,
} from '../lib/storage'

function fmtShort(min) {
  const mTotal = Math.round(min || 0)
  const h = Math.floor(mTotal / 60)
  const m = mTotal % 60
  if (h === 0) return `${m}dk`
  if (m === 0) return `${h}sa`
  return `${h}sa ${m}dk`
}

function formatTripRangeShort(tripDates) {
  if (!tripDates?.start || !tripDates?.end) return ''
  const opts = { day: 'numeric', month: 'short' }
  const s = new Date(`${tripDates.start}T00:00:00`).toLocaleDateString('tr-TR', opts)
  const e = new Date(`${tripDates.end}T00:00:00`).toLocaleDateString('tr-TR', opts)
  return `${s} – ${e}`
}

const STOP_COLORS = [
  { hex: '#A855F7', tint: 'rgba(168,85,247,0.14)', soft: 'rgba(168,85,247,0.28)', glow: 'rgba(168,85,247,0.35)' },
  { hex: '#3B82F6', tint: 'rgba(59,130,246,0.14)', soft: 'rgba(59,130,246,0.28)', glow: 'rgba(59,130,246,0.35)' },
  { hex: '#10B981', tint: 'rgba(16,185,129,0.14)', soft: 'rgba(16,185,129,0.28)', glow: 'rgba(16,185,129,0.35)' },
  { hex: '#F59E0B', tint: 'rgba(245,158,11,0.14)', soft: 'rgba(245,158,11,0.28)', glow: 'rgba(245,158,11,0.35)' },
  { hex: '#EC4899', tint: 'rgba(236,72,153,0.14)', soft: 'rgba(236,72,153,0.28)', glow: 'rgba(236,72,153,0.35)' },
  { hex: '#06B6D4', tint: 'rgba(6,182,212,0.14)', soft: 'rgba(6,182,212,0.28)', glow: 'rgba(6,182,212,0.35)' },
]
const colorFor = (i) => STOP_COLORS[i % STOP_COLORS.length]

const PERIOD_META = {
  morning: { label: 'Sabah Programı', emoji: '🌅', color: '#FBBF24' },
  afternoon: { label: 'Öğle & Öğleden Sonra', emoji: '☀️', color: '#A855F7' },
  evening: { label: 'Akşam Programı', emoji: '🌙', color: '#EC4899' },
}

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
    maxZoom: 19,
  },
}

const MAP_MARKER_COLOR = '#A855F7'
const MAP_MARKER_GLOW = 'rgba(168,85,247,0.55)'

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function RouteMap({ stops, geometry, mode, startPoint = null, tileType = 'streets', zoomControl = true }) {
  const mapRef = useRef(null)
  const mapInstance = useRef(null)
  const tileRef = useRef(null)

  useEffect(() => {
    if (!stops || stops.length === 0 || !mapRef.current) return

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
    const markers = []

    if (startPoint && typeof startPoint.lat === 'number' && typeof startPoint.lng === 'number') {
      const startIcon = L.divIcon({
        className: '',
        html: `<div style="background:#10B981;color:#fff;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;border:2px solid #fff;box-shadow:0 4px 16px rgba(16,185,129,0.65)">★</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      })
      markers.push(
        L.marker([startPoint.lat, startPoint.lng], { icon: startIcon })
          .addTo(map)
          .bindPopup(`<b>Başlangıç Noktası</b><br/>${escapeHtml(startPoint.label || 'Konumun')}`)
      )
    }

    stops.forEach((stop, i) => {
      if (typeof stop.lat !== 'number' || typeof stop.lng !== 'number') return
      const icon = L.divIcon({
        className: '',
        html: `<div style="background:${MAP_MARKER_COLOR};color:#fff;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;border:2px solid #fff;box-shadow:0 4px 16px ${MAP_MARKER_GLOW},0 0 0 4px rgba(168,85,247,0.18)">${i + 1}</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      })
      const travelInfo = i > 0 && stop.travelTimeFromPrev
        ? `<br/><span style="color:#888">${mode === 'driving' ? '🚗' : '🚶'} ${stop.travelTimeFromPrev} dk · ${stop.distanceFromPrev} km</span>`
        : ''
      markers.push(
        L.marker([stop.lat, stop.lng], { icon })
          .addTo(map)
          .bindPopup(`<b>${i + 1}. ${escapeHtml(stop.name)}</b><br/>${escapeHtml(stop.scheduledStart)}–${escapeHtml(stop.scheduledEnd)}${travelInfo}`)
      )
    })

    if (geometry?.coordinates?.length > 0) {
      const latlngs = geometry.coordinates.map(([lng, lat]) => [lat, lng])
      L.polyline(latlngs, { color: lineColor, weight: 4, opacity: 0.95, dashArray: '10 8', lineCap: 'round' }).addTo(map)
    } else if (stops.length >= 2) {
      const latlngs = stops.map(s => [s.lat, s.lng])
      L.polyline(latlngs, { color: lineColor, weight: 4, opacity: 0.9, dashArray: '10 8', lineCap: 'round' }).addTo(map)
    }

    if (markers.length === 1) {
      map.setView(markers[0].getLatLng(), 14)
    } else if (markers.length > 1) {
      const group = L.featureGroup(markers)
      map.fitBounds(group.getBounds().pad(0.25))
    }

    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove()
        mapInstance.current = null
      }
    }
  }, [stops, geometry, mode, startPoint, zoomControl])

  useEffect(() => {
    if (!mapInstance.current) return
    const cfg = TILE_LAYERS[tileType] || TILE_LAYERS.streets
    if (tileRef.current) mapInstance.current.removeLayer(tileRef.current)
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      subdomains: cfg.subdomains,
      maxZoom: cfg.maxZoom,
    }).addTo(mapInstance.current)
  }, [tileType])

  return <div ref={mapRef} style={{ width: '100%', height: '100%' }} />
}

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

function getPriceLabel(p) {
  if (!p?.price) return 'Ücretsiz'
  if (typeof p.price === 'object') {
    if (p.price.isFree) return 'Ücretsiz'
    if (p.price.from != null) return `${p.price.from} ${p.price.currency === 'TRY' ? 'TL' : (p.price.currency || 'TL')}`
    if (p.price.adult != null) return p.price.adult
  }
  return String(p.price)
}

export default function RouteView({
  city,
  likedPlaces = [],
  filters = { startTime: '09:00', maxHours: 8 },
  mode: appMode = 'tour',
  tripDates = null,
  initialSavedRoute = null,
  onBack,
  onRestart,
}) {
  const [route, setRoute] = useState(initialSavedRoute?.routeData || null)
  const [loading, setLoading] = useState(!initialSavedRoute?.routeData)
  const [error, setError] = useState(null)
  const [retryKey, setRetryKey] = useState(0)

  const [expandedId, setExpandedId] = useState(null)
  const [showMobileMap, setShowMobileMap] = useState(false)
  const [fullscreenMap, setFullscreenMap] = useState(false)
  const [mode, setMode] = useState(initialSavedRoute?.mode || 'walking')
  const [activeDayIdx, setActiveDayIdx] = useState(0)
  const [showBudget, setShowBudget] = useState(false)
  const [showOptions, setShowOptions] = useState(false)
  const [maxBudget, setMaxBudget] = useState('')
  const [startPoint, setStartPoint] = useState(null) // { lat, lng, label }
  const [locating, setLocating] = useState(false)

  const [savedRouteId, setSavedRouteId] = useState(initialSavedRoute?.id || null)
  const [toastMsg, setToastMsg] = useState('')
  const [tileType, setTileType] = useState('streets')
  const [savedPlaceIds, setSavedPlaceIds] = useState(() => new Set(getSavedPlaces().map(p => String(p.id))))

  const showToast = useCallback((msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(''), 2200)
  }, [])

  // Persist liked places into personal pool automatically
  useEffect(() => {
    if (likedPlaces.length > 0) {
      addPlacesToPool(likedPlaces)
      setSavedPlaceIds(new Set(getSavedPlaces().map(p => String(p.id))))
    }
  }, [likedPlaces])

  // Generate route via backend smart optimizer (OSRM + 2-opt + multi-day + Google Maps URLs)
  useEffect(() => {
    if (initialSavedRoute?.routeData && retryKey === 0 && !startPoint && !maxBudget && mode === (initialSavedRoute.mode || 'walking')) {
      setRoute(initialSavedRoute.routeData)
      setLoading(false)
      return
    }

    const placeIds = likedPlaces.filter(i => !i.startsAt && i.type !== 'event').map(p => p.id)
    const eventIds = likedPlaces.filter(i => i.startsAt || i.type === 'event').map(e => e.id)

    if (placeIds.length === 0 && eventIds.length === 0) {
      setRoute({ route: [], days: [], totalDays: 0, totalPlaces: 0, totalDuration: 0, totalTravelTime: 0, totalDistance: 0, totalBudget: { adult: 0, student: 0, tourist: 0 } })
      setLoading(false)
      return
    }

    const ctrl = new AbortController()
    setLoading(true)
    setError(null)

    fetch('/api/route/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        likedPlaceIds: placeIds,
        likedEventIds: eventIds,
        startTime: filters?.startTime || '09:00',
        maxHours: filters?.maxHours || 8,
        mode,
        maxDays: tripDates?.days ? Math.min(7, Math.max(1, tripDates.days)) : 3,
        tripStart: tripDates?.start || null,
        maxBudget: maxBudget ? Number(maxBudget) : null,
        startPoint,
      }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data.error || 'Rota oluşturulamadı')
        return data
      })
      .then((data) => {
        setRoute(data)
        setActiveDayIdx(0)
        setLoading(false)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setError(err.message || 'Rota oluşturulurken bir hata oluştu.')
        setLoading(false)
      })

    return () => ctrl.abort()
  }, [likedPlaces, filters?.startTime, filters?.maxHours, mode, tripDates?.start, tripDates?.days, startPoint, maxBudget, retryKey, initialSavedRoute])

  const activeDay = useMemo(() => {
    if (!route?.days || route.days.length === 0) return null
    return route.days[activeDayIdx] || route.days[0]
  }, [route, activeDayIdx])

  const stops = activeDay?.stops || route?.route || []
  const totalStops = activeDay ? activeDay.stops.length : route?.totalPlaces || 0
  const totalTimeMin = activeDay
    ? (activeDay.totalDuration || 0) + (activeDay.totalTravelTime || 0)
    : (route?.totalDuration || 0) + (route?.totalTravelTime || 0)
  const totalDistance = activeDay ? activeDay.totalDistance : route?.totalDistance || 0

  const dayGoogleMapsUrl = useMemo(() => {
    return activeDay?.googleMapsUrl || buildMultiStopRouteUrl(stops, mode, startPoint)
  }, [activeDay, stops, mode, startPoint])

  const timeWarning = useMemo(() => {
    if (!route || !activeDay) return null
    const dayMin = (activeDay.totalDuration || 0) + (activeDay.totalTravelTime || 0)
    if (dayMin > 660) return { level: 'danger', text: `Bu gün yaklaşık ${Math.round(dayMin / 60)} saat sürüyor — oldukça yoğun.` }
    if (dayMin > 480) return { level: 'warn', text: `Dikkat: Bu gün yoğun (${Math.round(dayMin / 60)} saat). Mola vermeyi unutma!` }
    return null
  }, [route, activeDay])

  const modeWarning = useMemo(() => {
    if (!route || !activeDay || mode !== 'walking') return null
    if (activeDay.totalDistance > 10) {
      return `Bu günde toplam ${activeDay.totalDistance} km mesafe var. Araba veya toplu taşıma daha konforlu olabilir.`
    }
    return null
  }, [route, activeDay, mode])

  const handleUseMyLocation = () => {
    if (startPoint) {
      setStartPoint(null)
      showToast('Başlangıç noktası kaldırıldı')
      return
    }
    if (!navigator.geolocation) {
      showToast('Tarayıcı konum özelliğini desteklemiyor')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setStartPoint({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          label: 'Mevcut Konumum',
        })
        setLocating(false)
        showToast('Konumun başlangıç noktası olarak ayarlandı ✓')
      },
      () => {
        setLocating(false)
        showToast('Konum izni alınamadı')
      },
      { timeout: 8000 }
    )
  }

  const handleSaveRoute = () => {
    if (!route || stops.length === 0) return
    const saved = saveRouteItem({
      id: savedRouteId || undefined,
      title: `${city?.name || 'Türkiye'} ${route.totalDays > 1 ? `${route.totalDays} Günlük` : 'Günlük'} Rota`,
      cityId: city?.id || null,
      cityName: city?.name || 'Şehir',
      cityImage: city?.image || stops[0]?.image || '',
      mode,
      tripDates,
      likedPlaces,
      totalDays: route.totalDays,
      totalPlaces: route.totalPlaces,
      totalDistance: route.totalDistance,
      totalDuration: route.totalDuration,
      googleMapsUrl: dayGoogleMapsUrl,
      routeData: route,
    })
    setSavedRouteId(saved.id)
    showToast('Rota "Rotalarım" listesine kaydedildi ✓')
  }

  const handleShare = async () => {
    const shareUrl = dayGoogleMapsUrl || window.location.href
    const text = `${city?.name || 'TravelSwipe'} Rotam — ${totalStops} durak, ${fmtShort(totalTimeMin)}`
    if (navigator.share) {
      try { await navigator.share({ title: text, text, url: shareUrl }) } catch {}
    } else {
      try {
        await navigator.clipboard.writeText(`${text}\n${shareUrl}`)
        showToast('Google Maps rota bağlantısı kopyalandı ✓')
      } catch {}
    }
  }

  const handleTogglePlaceFav = (place) => {
    const next = toggleSavedPlace(place)
    setSavedPlaceIds(new Set(next.map(p => String(p.id))))
  }

  if (loading) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-4 bg-[#0b1020]">
        <div className="w-10 h-10 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
        <p className="text-white/70 text-sm font-medium">Akıllı rotan optimize ediliyor...</p>
        <p className="text-white/40 text-xs">Mesafeler, kapanış saatleri ve harita hesaplanıyor</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="h-full flex flex-col items-center justify-center px-6 text-center bg-[#0b1020]">
        <div className="text-5xl mb-4">⚠️</div>
        <h3 className="text-lg font-bold text-white mb-2">Rota oluşturulamadı</h3>
        <p className="text-white/60 text-sm mb-6 max-w-xs">{error}</p>
        <div className="flex gap-3">
          <button onClick={onBack} className="bg-white/[0.06] border border-white/10 text-white font-medium px-6 py-2.5 rounded-2xl">
            Geri Dön
          </button>
          <button onClick={() => setRetryKey(k => k + 1)} className="bg-purple-500 text-white font-semibold px-6 py-2.5 rounded-2xl">
            Tekrar Dene
          </button>
        </div>
      </div>
    )
  }

  if (!route || route.route.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center px-6 text-center bg-[#0b1020]">
        <div className="text-5xl mb-4">🧭</div>
        <h3 className="text-lg font-bold text-white mb-2">Uygun durak bulunamadı</h3>
        <p className="text-white/60 text-sm mb-6 max-w-xs">
          Daha fazla yer beğenebilir, bütçe limitini artırabilir veya günlük süreyi genişletebilirsin.
        </p>
        <div className="flex gap-3">
          <button onClick={onBack} className="bg-purple-500 text-white font-semibold px-6 py-2.5 rounded-2xl">
            Kartlara Dön
          </button>
          {maxBudget && (
            <button onClick={() => setMaxBudget('')} className="bg-white/[0.08] text-white font-medium px-5 py-2.5 rounded-2xl">
              Bütçe Limitini Kaldır
            </button>
          )}
        </div>
      </div>
    )
  }

  const fmt = (min) => {
    const mTotal = Math.round(min || 0)
    const h = Math.floor(mTotal / 60)
    const m = mTotal % 60
    return h > 0 ? `${h}sa ${m}dk` : `${m}dk`
  }

  const mapPanel = (
    <div className="relative w-full h-full rounded-2xl overflow-hidden border border-white/10 bg-[#0b1020]">
      <RouteMap
        stops={stops}
        geometry={activeDay?.geometry || route.geometry}
        mode={mode}
        startPoint={startPoint}
        tileType={tileType}
      />

      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1000] bg-black/60 backdrop-blur-md border border-white/15 rounded-full p-1 flex shadow-xl">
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

      <button
        onClick={() => setFullscreenMap(true)}
        className="absolute top-3 right-3 bg-black/60 backdrop-blur-md text-white/90 w-9 h-9 rounded-full flex items-center justify-center z-[1000] border border-white/15"
        title="Tam ekran"
      >
        <IconExpand className="w-4 h-4" />
      </button>

      <button
        onClick={() => openInGoogleMaps(dayGoogleMapsUrl)}
        className="absolute bottom-3 right-3 bg-purple-500 hover:bg-purple-600 text-white text-[11px] font-semibold px-3.5 py-2 rounded-xl shadow-xl z-[1000] flex items-center gap-1.5 transition"
      >
        <IconPin className="w-3.5 h-3.5" />
        Google Maps
      </button>

      <div className="absolute bottom-3 left-3 right-32 z-[1000]">
        <div className="bg-black/70 backdrop-blur-lg border border-emerald-400/30 rounded-xl p-2.5 flex items-start gap-2 shadow-xl">
          <div className="w-6 h-6 rounded-full bg-emerald-500/30 border border-emerald-400/50 flex items-center justify-center flex-shrink-0">
            <span className="text-emerald-300 text-[11px]">✓</span>
          </div>
          <div>
            <p className="text-emerald-300 font-semibold text-[11px]">
              {route.osrmUsed ? 'Gerçek Yol Rotası (OSRM)' : 'Akıllı Sıralama Hazır'}
            </p>
            <p className="text-white/75 text-[10px] mt-0.5 leading-snug">
              {totalStops} durak · {fmtShort(totalTimeMin)} · {totalDistance} km
            </p>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <div className="h-full flex flex-col bg-[#0b1020] text-white overflow-hidden">
      {/* ÜST BAR */}
      <div className="flex-shrink-0 px-4 pt-4 pb-2 flex items-start gap-3">
        <button
          onClick={onBack}
          className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 text-white flex items-center justify-center hover:bg-white/10 active:scale-95 transition flex-shrink-0"
          aria-label="Geri"
        >
          <IconBack className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] text-purple-300 font-semibold">
            {city?.name || 'Türkiye'} · {route.totalDays > 1 ? `${route.totalDays} Günlük Plan` : 'Günlük Akıllı Rota'}
            {tripDates ? ` · ${formatTripRangeShort(tripDates)}` : ''}
          </p>
          <h1 className="text-[20px] font-bold leading-tight truncate">
            {appMode === 'today' ? 'Bugünkü Planın' : 'Gezi Rotan Hazır'}
          </h1>
          <p className="text-[11px] text-white/50 mt-0.5">
            Sabah, öğle ve akşam saatlerine göre coğrafi optimize edildi
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => setShowOptions(v => !v)}
            className={`px-3 h-9 rounded-xl border text-[11px] font-semibold transition ${
              showOptions || startPoint || maxBudget
                ? 'bg-purple-500/20 border-purple-400/50 text-purple-200'
                : 'bg-white/5 border-white/10 text-white/80 hover:bg-white/10'
            }`}
          >
            ⚙️ Ayarlar
          </button>
          <button
            onClick={handleShare}
            className="px-3 h-9 rounded-xl bg-white/5 border border-white/10 text-white flex items-center gap-1.5 hover:bg-white/10 active:scale-95 transition text-[12px] font-medium"
          >
            <IconShare className="w-4 h-4" />
            <span className="hidden sm:inline">Paylaş</span>
          </button>
        </div>
      </div>

      {/* GELİŞMİŞ ROTA AYARLARI (Başlangıç noktası + Bütçe limiti) */}
      {showOptions && (
        <div className="flex-shrink-0 mx-4 mb-2 p-3 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-wrap items-center gap-3">
          <button
            onClick={handleUseMyLocation}
            disabled={locating}
            className={`px-3 py-2 rounded-xl text-[11px] font-semibold border transition flex items-center gap-1.5 ${
              startPoint
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                : 'bg-white/[0.06] border-white/10 text-white/80 hover:bg-white/10'
            }`}
          >
            <span>📍</span>
            {locating ? 'Konum alınıyor...' : startPoint ? 'Başlangıç: Konumum (Kaldır)' : 'Başlangıç: Konumumu Kullan'}
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <label className="text-[11px] text-white/60">Max Bütçe (TL):</label>
            <input
              type="number"
              min="0"
              step="50"
              value={maxBudget}
              onChange={(e) => setMaxBudget(e.target.value)}
              placeholder="Sınırsız"
              className="w-24 bg-white/[0.06] border border-white/10 rounded-xl px-2.5 py-1.5 text-[12px] text-white placeholder-white/35 outline-none focus:border-purple-400"
            />
          </div>
        </div>
      )}

      {/* STAT KARTLARI */}
      <div className="flex-shrink-0 px-4 pb-2 grid grid-cols-3 gap-2">
        <StatCard icon={<IconPin className="w-4 h-4" />} accent="purple" label="Durak" value={totalStops} sub={route.droppedCount > 0 ? `+${route.droppedCount} sığmadı` : 'Optimize'} />
        <StatCard icon={<IconClock className="w-4 h-4" />} accent="emerald" label="Toplam Süre" value={fmtShort(totalTimeMin)} sub={mode === 'driving' ? 'Arabayla' : 'Yürüyerek'} />
        <StatCard icon={<IconWalk className="w-4 h-4" />} accent="amber" label="Mesafe" value={`${totalDistance} km`} sub={route.osrmUsed ? 'Gerçek yol' : 'Tahmini'} />
      </div>

      {/* GÜN SEKMELERİ + ULAŞIM MODU */}
      <div className="flex-shrink-0 px-4 py-1.5 flex items-center gap-2 flex-wrap">
        {route.totalDays > 1 && (
          <div className="flex gap-1.5 overflow-x-auto scrollbar-none">
            {route.days.map((d, idx) => {
              const dateLabel = d.dayDate
                ? new Date(d.dayDate).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
                : null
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
                  {dateLabel && <span className="opacity-75">· {dateLabel}</span>}
                  <span className={`text-[9px] px-1.5 rounded-full ${activeDayIdx === idx ? 'bg-white/25' : 'bg-white/10'}`}>
                    {d.stops?.length || 0}
                  </span>
                </button>
              )
            })}
          </div>
        )}
        <div className="flex bg-white/5 rounded-lg p-0.5 border border-white/10 ml-auto">
          <button
            onClick={() => setMode('walking')}
            className={`px-3 py-1 rounded-md text-[11px] font-semibold transition ${
              mode === 'walking' ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white' : 'opacity-60'
            }`}
          >
            🚶 Yürüyerek
          </button>
          <button
            onClick={() => setMode('driving')}
            className={`px-3 py-1 rounded-md text-[11px] font-semibold transition ${
              mode === 'driving' ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white' : 'opacity-60'
            }`}
          >
            🚗 Arabayla
          </button>
        </div>
      </div>

      {/* İKİ SÜTUN ANA İÇERİK */}
      <div className="flex-1 min-h-0 flex gap-3 px-4 pb-2 overflow-hidden">
        {/* SOL: Sabah / Öğle / Akşam Timeline */}
        <div className="flex-1 min-w-0 overflow-y-auto overscroll-contain pr-1">
          <div className="lg:hidden mb-3">
            <button
              onClick={() => setShowMobileMap(v => !v)}
              className="w-full py-2 text-[12px] text-purple-300 bg-purple-500/10 border border-purple-400/20 rounded-xl flex items-center justify-center gap-1.5"
            >
              🗺️ {showMobileMap ? 'Haritayı Gizle' : 'Haritayı Göster'}
            </button>
            {showMobileMap && (
              <div className="mt-2 rounded-2xl overflow-hidden" style={{ height: 240 }}>
                {mapPanel}
              </div>
            )}
          </div>

          {modeWarning && (
            <div className="mb-3 p-3 rounded-2xl border bg-amber-500/10 border-amber-400/20 flex gap-2.5 items-start">
              <span className="text-base">🚗</span>
              <div className="flex-1">
                <p className="text-[11px] text-amber-200 font-medium">{modeWarning}</p>
                <button onClick={() => setMode('driving')} className="mt-1 text-[10px] font-semibold text-amber-300 underline">
                  Araba moduna geç
                </button>
              </div>
            </div>
          )}

          {timeWarning && (
            <div className={`mb-3 p-3 rounded-2xl border flex gap-2.5 items-start ${
              timeWarning.level === 'danger' ? 'bg-red-500/10 border-red-400/20' : 'bg-amber-500/10 border-amber-400/20'
            }`}>
              <span>{timeWarning.level === 'danger' ? '⏰' : '⚡'}</span>
              <p className={`text-[11px] font-medium ${timeWarning.level === 'danger' ? 'text-red-200' : 'text-amber-200'}`}>
                {timeWarning.text}
              </p>
            </div>
          )}

          {activeDay && (activeDay.budget?.adult > 0 || activeDay.budget?.student > 0 || activeDay.budget?.tourist > 0) && (
            <div className="mb-3">
              <button
                onClick={() => setShowBudget(!showBudget)}
                className="w-full bg-white/[0.04] border border-white/10 rounded-2xl p-3 flex items-center justify-between hover:border-amber-400/30 transition"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-base">💰</span>
                  <div className="text-left">
                    <p className="text-[10px] text-white/50">
                      {route.totalDays > 1 ? `Gün ${activeDay.dayNumber} Tahmini Giriş Bütçesi` : 'Tahmini Giriş Bütçesi'}
                    </p>
                    <p className="text-[13px] font-bold text-white">{activeDay.budget.adult} TL</p>
                  </div>
                </div>
                <IconChevronDown className={`w-4 h-4 text-white/40 transition-transform ${showBudget ? 'rotate-180' : ''}`} />
              </button>
              {showBudget && (
                <div className="mt-2 bg-white/[0.03] border border-white/10 rounded-2xl p-3 grid grid-cols-3 gap-2">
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
              )}
            </div>
          )}

          {/* TIMELINE (Sabah / Öğle / Akşam başlıklarıyla) */}
          {stops.map((place, i) => {
            const c = colorFor(i)
            const isExpanded = expandedId === place.id
            const isLast = i === stops.length - 1
            const isPlaceFav = savedPlaceIds.has(String(place.id))
            const prevPeriod = i > 0 ? stops[i - 1].period : null
            const showPeriodHeader = place.period && place.period !== prevPeriod && PERIOD_META[place.period]
            const isEvent = place.type === 'event' || Boolean(place.startsAt)

            return (
              <div key={`${place.id}-${i}`}>
                {showPeriodHeader && (
                  <div className="flex items-center gap-2 mb-2 mt-2">
                    <span className="text-sm">{PERIOD_META[place.period].emoji}</span>
                    <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: PERIOD_META[place.period].color }}>
                      {PERIOD_META[place.period].label}
                    </span>
                    <span className="flex-1 h-px bg-white/10" />
                  </div>
                )}

                <div className="flex gap-3">
                  <div className="w-[44px] flex-shrink-0 flex flex-col items-center pt-2">
                    <span className="text-[10px] font-bold tabular-nums" style={{ color: c.hex }}>
                      {place.scheduledStart}
                    </span>
                    <div
                      className="w-3 h-3 rounded-full mt-1.5"
                      style={{ background: c.hex, boxShadow: `0 0 0 3px rgba(255,255,255,0.05), 0 0 12px ${c.glow}` }}
                    />
                    {!isLast && (
                      <div
                        className="w-[2px] flex-1 mt-1.5 min-h-[56px]"
                        style={{ background: `repeating-linear-gradient(180deg, ${c.glow} 0 4px, transparent 4px 8px)` }}
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 mb-3">
                    <div
                      onClick={() => setExpandedId(isExpanded ? null : place.id)}
                      className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden hover:bg-white/[0.07] transition cursor-pointer"
                      style={isExpanded ? { boxShadow: `0 12px 32px -12px ${c.glow}`, borderColor: c.soft } : undefined}
                    >
                      <div className="flex gap-3 p-2.5">
                        <div className="relative w-[84px] h-[84px] rounded-xl overflow-hidden flex-shrink-0 bg-white/5">
                          {place.image && (
                            <img
                              src={place.image}
                              alt={place.name}
                              loading="lazy"
                              className="w-full h-full object-cover"
                              onError={(e) => { e.target.style.display = 'none' }}
                            />
                          )}
                          <div
                            className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold text-white"
                            style={{ background: c.hex }}
                          >
                            {i + 1}
                          </div>
                        </div>

                        <div className="flex-1 min-w-0 py-0.5">
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <h3 className="text-white font-semibold text-[14.5px] leading-tight truncate">{place.name}</h3>
                            <button
                              onClick={(e) => { e.stopPropagation(); handleTogglePlaceFav(place) }}
                              className={`flex-shrink-0 transition ${isPlaceFav ? 'text-pink-400' : 'text-white/40 hover:text-pink-300'}`}
                              aria-label="Favorilere ekle"
                            >
                              {isPlaceFav ? <IconHeartFilled className="w-4 h-4" /> : <IconHeart className="w-4 h-4" />}
                            </button>
                          </div>

                          <div className="flex items-center gap-2 text-[11px] text-white/60 mb-1 flex-wrap">
                            <span className="flex items-center gap-1">
                              <IconClock className="w-3 h-3" />
                              {fmt(place.duration)}
                            </span>
                            <span className="text-[10px] text-emerald-300 font-semibold">{getPriceLabel(place)}</span>
                            {isEvent && (
                              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-pink-500/20 text-pink-200 border border-pink-400/30">
                                🎟️ Etkinlik
                              </span>
                            )}
                            {place.rating && (
                              <span className="ml-auto flex items-center gap-0.5">
                                <IconStar className="w-3 h-3 text-amber-400" />
                                <span className="text-white/80 font-semibold">{place.rating}</span>
                              </span>
                            )}
                          </div>

                          <p className="text-[11px] text-white/65 leading-snug line-clamp-2">{place.description}</p>
                        </div>
                      </div>

                      {(place.isClosedOnArrival || place.wouldMissClose) && (
                        <div className="px-3 pb-2.5">
                          <p className="text-[10px] text-red-300 bg-red-500/10 border border-red-400/20 rounded-lg px-2 py-1.5">
                            ⚠️ {place.isClosedOnArrival ? 'Varış saatinde kapalı olabilir' : 'Kapanışa yetişemeyebilirsin'}
                          </p>
                        </div>
                      )}

                      {isExpanded && (
                        <div className="px-3 pb-3 pt-2 space-y-2 border-t border-white/10">
                          {place.address && (
                            <p className="text-[11px] text-white/60">📍 {place.address}</p>
                          )}
                          {place.visitTip && (
                            <div className="rounded-xl p-2.5 border" style={{ background: c.tint, borderColor: c.soft }}>
                              <p className="text-[11px]" style={{ color: c.hex }}>💡 {place.visitTip}</p>
                            </div>
                          )}
                          {place.story && <p className="text-[10.5px] text-white/55 leading-relaxed">{place.story}</p>}

                          {!isEvent && place.price && typeof place.price === 'object' && place.price.adult != null && (
                            <div className="grid grid-cols-3 divide-x divide-white/10 bg-white/[0.04] rounded-lg overflow-hidden">
                              <div className="text-center py-2">
                                <p className="text-[9px] text-white/40">🎓 Öğrenci</p>
                                <p className="text-[10px] text-white/85 font-medium">{place.price.student || '—'}</p>
                              </div>
                              <div className="text-center py-2">
                                <p className="text-[9px] text-white/40">🧑 Tam</p>
                                <p className="text-[10px] text-white/85 font-medium">{place.price.adult || '—'}</p>
                              </div>
                              <div className="text-center py-2">
                                <p className="text-[9px] text-white/40">✈️ Turist</p>
                                <p className="text-[10px] text-white/85 font-medium">{place.price.tourist || '—'}</p>
                              </div>
                            </div>
                          )}

                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              openInGoogleMaps(buildSingleDirectionUrl(place.lat, place.lng, mode, startPoint))
                            }}
                            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border font-semibold text-[12px]"
                            style={{ background: c.tint, borderColor: c.soft, color: c.hex }}
                          >
                            <IconPin className="w-3.5 h-3.5" />
                            Google Maps ile Yol Tarifi
                          </button>
                        </div>
                      )}
                    </div>

                    {!isLast && (
                      <div className="flex items-center gap-2 mt-1.5 pl-1">
                        <IconWalk className="w-3.5 h-3.5 text-white/40" />
                        <span className="text-[10px] text-white/55">
                          {mode === 'driving' ? 'Sürüş' : 'Yürüme'} {stops[i + 1]?.travelTimeFromPrev || '~'} dk
                          {stops[i + 1]?.distanceFromPrev > 0 && ` (${stops[i + 1].distanceFromPrev >= 1 ? `${stops[i + 1].distanceFromPrev} km` : `${Math.round(stops[i + 1].distanceFromPrev * 1000)} m`})`}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })}

          <div className="flex gap-3 mt-1">
            <div className="w-[44px] flex flex-col items-center pt-1 flex-shrink-0">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-500/40">
                <span className="text-base">🏁</span>
              </div>
            </div>
            <div className="flex-1 rounded-2xl border border-emerald-400/20 p-3 mb-2"
                 style={{ background: 'linear-gradient(180deg, rgba(16,185,129,0.12) 0%, rgba(16,185,129,0.04) 100%)' }}>
              <p className="text-emerald-300 font-semibold text-[13px]">
                {route.totalDays > 1 ? `Gün ${activeDay?.dayNumber} Tamamlandı! 🎉` : 'Gezi Planın Hazır! 🎉'}
              </p>
              <p className="text-white/55 text-[10px] mt-0.5">
                {totalStops} durak · {fmt(activeDay ? activeDay.totalDuration : route.totalDuration)} gezi · {totalDistance} km
              </p>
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
        </div>

        {/* SAĞ: Sabit Harita (Desktop) */}
        <div className="hidden lg:block w-[44%] max-w-[540px] flex-shrink-0">
          {mapPanel}
        </div>
      </div>

      {/* ALT AKSİYON BARI */}
      <div className="flex-shrink-0 px-4 pt-2 pb-4 flex gap-2 border-t border-white/[0.06] bg-[#0b1020]">
        <button
          onClick={() => openInGoogleMaps(dayGoogleMapsUrl)}
          className="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-purple-500 via-pink-500 to-blue-500 text-white font-semibold text-[14px] shadow-lg shadow-purple-500/40 hover:scale-[1.01] active:scale-95 transition flex items-center justify-center gap-2"
        >
          <IconPlay className="w-4 h-4" />
          Google Maps'te Başlat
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
          className={`px-4 h-[52px] rounded-2xl border flex items-center gap-1.5 active:scale-95 transition text-[12px] font-semibold ${
            savedRouteId ? 'bg-amber-500/20 border-amber-400/50 text-amber-300' : 'bg-white/5 border-white/10 text-white hover:bg-white/10'
          }`}
        >
          <IconBookmark className="w-4 h-4" style={savedRouteId ? { fill: 'currentColor' } : undefined} />
          {savedRouteId ? 'Kaydedildi' : 'Kaydet'}
        </button>
      </div>

      {toastMsg && (
        <div className="fixed left-1/2 bottom-24 -translate-x-1/2 px-4 py-2 bg-[#161e35] border border-purple-400/30 text-white text-[12px] font-medium rounded-full shadow-xl z-[3000]">
          {toastMsg}
        </div>
      )}

      {/* TAM EKRAN HARİTA MODAL */}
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
            <RouteMap
              stops={stops}
              geometry={activeDay?.geometry || route.geometry}
              mode={mode}
              startPoint={startPoint}
              tileType={tileType}
            />
            <button
              onClick={() => openInGoogleMaps(dayGoogleMapsUrl)}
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

const ACCENTS = {
  purple: { bg: 'bg-purple-500/15', border: 'border-purple-400/25', text: 'text-purple-300' },
  emerald: { bg: 'bg-emerald-500/15', border: 'border-emerald-400/25', text: 'text-emerald-300' },
  amber: { bg: 'bg-amber-500/15', border: 'border-amber-400/25', text: 'text-amber-300' },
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
        {sub && <p className="text-[9px] text-white/40 leading-none mt-0.5 truncate">{sub}</p>}
      </div>
    </div>
  )
}
