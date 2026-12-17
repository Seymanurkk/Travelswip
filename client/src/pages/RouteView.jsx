import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useApp } from '../context/AppContext'
import { apiFetch, buildGoogleMapsRouteUrl, getCategoryMeta } from '../lib/api'

function fmtDuration(min) {
  const m = Math.round(min || 0)
  const h = Math.floor(m / 60)
  const rem = m % 60
  if (h === 0) return `${rem} dk`
  if (rem === 0) return `${h} sa`
  return `${h} sa ${rem} dk`
}

const PERIOD_META = {
  morning:   { label: 'Sabah Programı',  icon: '🌅', range: '08:00 – 12:00', color: 'text-amber-300' },
  afternoon: { label: 'Öğle & Öğleden Sonra', icon: '☀️', range: '12:00 – 17:30', color: 'text-sky-300' },
  evening:   { label: 'Akşam Programı',  icon: '🌆', range: '17:30+',        color: 'text-purple-300' },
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
  },
}

function RouteMap({ stops, geometry, mode, startPoint, tileType = 'streets' }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const tileRef = useRef(null)

  useEffect(() => {
    if (!containerRef.current || !stops || stops.length === 0) return

    if (mapRef.current) {
      mapRef.current.remove()
      mapRef.current = null
    }

    const map = L.map(containerRef.current, { zoomControl: true })
    mapRef.current = map

    const cfg = TILE_LAYERS[tileType] || TILE_LAYERS.streets
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      subdomains: cfg.subdomains,
      maxZoom: cfg.maxZoom || 19,
    }).addTo(map)

    const markers = []

    if (startPoint?.lat != null && startPoint?.lng != null) {
      const originIcon = L.divIcon({
        className: '',
        html: `<div style="background:#10B981;color:#052e16;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:900;border:2px solid #fff;box-shadow:0 4px 14px rgba(16,185,129,0.55)">S</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      })
      markers.push(
        L.marker([startPoint.lat, startPoint.lng], { icon: originIcon })
          .addTo(map)
          .bindPopup(`<b>Başlangıç</b><br/>${startPoint.label || 'Konumun'}`)
      )
    }

    stops.forEach((stop, i) => {
      if (typeof stop.lat !== 'number' || typeof stop.lng !== 'number') return
      const icon = L.divIcon({
        className: '',
        html: `<div style="background:#A855F7;color:#fff;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;border:2px solid #fff;box-shadow:0 4px 16px rgba(168,85,247,0.55)">${i + 1}</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      })
      const travelLine = i > 0 && stop.travelTimeFromPrev
        ? `<br/><span style="color:#666">${mode === 'driving' ? '🚗' : '🚶'} ${stop.travelTimeFromPrev} dk · ${stop.distanceFromPrev} km</span>`
        : ''
      markers.push(
        L.marker([stop.lat, stop.lng], { icon })
          .addTo(map)
          .bindPopup(`<b>${i + 1}. ${stop.name}</b><br/>${stop.scheduledStart}–${stop.scheduledEnd}${travelLine}`)
      )
    })

    const lineColor = mode === 'driving' ? '#F59E0B' : '#A855F7'
    if (geometry?.coordinates?.length > 1) {
      const latlngs = geometry.coordinates.map(([lng, lat]) => [lat, lng])
      L.polyline(latlngs, { color: lineColor, weight: 4, opacity: 0.92, dashArray: '10 7', lineCap: 'round' }).addTo(map)
    } else {
      const latlngs = stops
        .filter(s => typeof s.lat === 'number' && typeof s.lng === 'number')
        .map(s => [s.lat, s.lng])
      if (startPoint?.lat != null && startPoint?.lng != null) {
        latlngs.unshift([startPoint.lat, startPoint.lng])
      }
      if (latlngs.length > 1) {
        L.polyline(latlngs, { color: lineColor, weight: 4, opacity: 0.92, dashArray: '10 7', lineCap: 'round' }).addTo(map)
      }
    }

    if (markers.length > 0) {
      const group = L.featureGroup(markers)
      map.fitBounds(group.getBounds().pad(0.22))
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
      }
    }
  }, [stops, geometry, mode, startPoint])

  useEffect(() => {
    if (!mapRef.current) return
    const cfg = TILE_LAYERS[tileType] || TILE_LAYERS.streets
    if (tileRef.current) mapRef.current.removeLayer(tileRef.current)
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      subdomains: cfg.subdomains,
      maxZoom: cfg.maxZoom || 19,
    }).addTo(mapRef.current)
  }, [tileType])

  return <div ref={containerRef} className="w-full h-full min-h-[260px]" />
}

export default function RouteView({
  city,
  likedPlaces = [],
  filters = {},
  tripDates = null,
  initialSavedRoute = null,
  onBack,
  onRestart,
  onOpenPlace,
}) {
  const { hobbies, saveRoute } = useApp()

  // Rota planlama parametreleri
  const [mode, setMode] = useState(initialSavedRoute?.mode || 'walking')
  const [maxDays, setMaxDays] = useState(tripDates?.days || initialSavedRoute?.totalDays || 1)
  const [startTime, setStartTime] = useState(filters.startTime || '09:00')
  const [maxHours, setMaxHours] = useState(filters.maxHours || 9)
  const [budgetMax, setBudgetMax] = useState('')
  const [budgetTier, setBudgetTier] = useState('adult')
  const [startPoint, setStartPoint] = useState(null)
  const [gpsLoading, setGpsLoading] = useState(false)
  const [showSettings, setShowSettings] = useState(false)

  // Sonuç state
  const [route, setRoute] = useState(initialSavedRoute ? {
    route: initialSavedRoute.stops || [],
    days: initialSavedRoute.days?.length ? initialSavedRoute.days : [{
      dayNumber: 1,
      stops: initialSavedRoute.stops || [],
      totalDuration: initialSavedRoute.totalDuration || 0,
      totalTravelTime: 0,
      totalDistance: initialSavedRoute.totalDistance || 0,
      budget: initialSavedRoute.totalBudget || { adult: 0, student: 0, tourist: 0 },
      googleMapsUrl: initialSavedRoute.googleMapsUrl || buildGoogleMapsRouteUrl(initialSavedRoute.stops || [], initialSavedRoute.mode || 'walking'),
    }],
    totalDays: initialSavedRoute.totalDays || 1,
    totalPlaces: (initialSavedRoute.stops || []).length,
    totalDuration: initialSavedRoute.totalDuration || 0,
    totalTravelTime: 0,
    totalDistance: initialSavedRoute.totalDistance || 0,
    totalBudget: initialSavedRoute.totalBudget || { adult: 0, student: 0, tourist: 0 },
    googleMapsUrl: initialSavedRoute.googleMapsUrl || buildGoogleMapsRouteUrl(initialSavedRoute.stops || [], initialSavedRoute.mode || 'walking'),
    mode: initialSavedRoute.mode || 'walking',
  } : null)

  const [loading, setLoading] = useState(!initialSavedRoute)
  const [error, setError] = useState(null)
  const [activeDayIdx, setActiveDayIdx] = useState(0)
  const [tileType, setTileType] = useState('streets')
  const [savedToast, setSavedToast] = useState('')
  const [isSaved, setIsSaved] = useState(Boolean(initialSavedRoute))

  const placeIds = useMemo(
    () => (likedPlaces || []).map(p => (typeof p === 'object' ? p.id : p)).filter(Boolean),
    [likedPlaces]
  )

  useEffect(() => {
    if (initialSavedRoute && placeIds.length === 0) return
    if (placeIds.length === 0) {
      setLoading(false)
      setError('Rota oluşturmak için en az 1 yer seçmelisin.')
      return
    }

    let cancelled = false
    setLoading(true)
    setError(null)
    setIsSaved(false)

    apiFetch('/api/route/generate', {
      method: 'POST',
      body: {
        likedPlaceIds: placeIds,
        startTime,
        maxHours: Number(maxHours) || 9,
        mode,
        maxDays: Math.min(7, Math.max(1, Number(maxDays) || 1)),
        budgetMax: budgetMax !== '' ? Number(budgetMax) : null,
        budgetTier,
        startPoint,
        interests: hobbies,
      },
    })
      .then(data => {
        if (cancelled) return
        setRoute(data)
        setActiveDayIdx(0)
        setLoading(false)
      })
      .catch(err => {
        if (cancelled) return
        setError(err.message || 'Rota oluşturulamadı.')
        setLoading(false)
      })

    return () => { cancelled = true }
  }, [placeIds, startTime, maxHours, mode, maxDays, budgetMax, budgetTier, startPoint, hobbies, initialSavedRoute])

  const activeDay = useMemo(() => {
    if (!route?.days || route.days.length === 0) return null
    return route.days[activeDayIdx] || route.days[0]
  }, [route, activeDayIdx])

  const stops = activeDay?.stops || route?.route || []

  const activeDayMapsUrl = useMemo(() => {
    return activeDay?.googleMapsUrl || buildGoogleMapsRouteUrl(stops, mode, activeDayIdx === 0 ? startPoint : null)
  }, [activeDay, stops, mode, activeDayIdx, startPoint])

  const groupedPeriods = useMemo(() => {
    const groups = { morning: [], afternoon: [], evening: [] }
    stops.forEach((s, idx) => {
      const key = s.period && groups[s.period] ? s.period : 'morning'
      groups[key].push({ ...s, _stopNumber: idx + 1 })
    })
    return groups
  }, [stops])

  const handleUseGpsStart = () => {
    if (!navigator.geolocation) {
      setSavedToast('Tarayıcı konum özelliğini desteklemiyor.')
      setTimeout(() => setSavedToast(''), 2500)
      return
    }
    setGpsLoading(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setStartPoint({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: 'Mevcut Konumum',
        })
        setGpsLoading(false)
      },
      () => {
        setGpsLoading(false)
        setSavedToast('Konum izni alınamadı.')
        setTimeout(() => setSavedToast(''), 2500)
      },
      { timeout: 8000 }
    )
  }

  const handleSaveRoute = async () => {
    if (!route || stops.length === 0) return
    await saveRoute({
      title: `${city?.name || 'Türkiye'} ${route.totalDays} Günlük Rota`,
      cityId: city?.id || stops[0]?.cityId || 'turkiye',
      cityName: city?.name || stops[0]?.cityName || 'Türkiye',
      mode,
      totalDays: route.totalDays || 1,
      totalDistance: route.totalDistance || 0,
      totalDuration: route.totalDuration || 0,
      totalBudget: route.totalBudget || { adult: 0, student: 0, tourist: 0 },
      googleMapsUrl: route.googleMapsUrl || activeDayMapsUrl,
      stops: route.route || stops,
      days: route.days || [],
    })
    setIsSaved(true)
    setSavedToast('Rota kaydedildi! "Rotalarım" sekmesinden ulaşabilirsin.')
    setTimeout(() => setSavedToast(''), 3000)
  }

  const handleCopyMapsLink = async () => {
    if (!activeDayMapsUrl) return
    try {
      await navigator.clipboard.writeText(activeDayMapsUrl)
      setSavedToast('Google Maps rota bağlantısı kopyalandı!')
      setTimeout(() => setSavedToast(''), 2200)
    } catch {}
  }

  return (
    <div className="h-full flex flex-col bg-[#090614] text-white overflow-hidden">
      {/* ÜST BAR */}
      <header className="flex-shrink-0 px-4 sm:px-6 py-3.5 border-b border-white/[0.08] bg-[#0b0818] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-[13px] font-semibold hover:bg-white/[0.12]"
          >
            ← Geri
          </button>
          <div>
            <h1 className="text-[16px] sm:text-[18px] font-extrabold leading-tight">
              {city?.name || 'Gezi'} Akıllı Rotan
            </h1>
            <p className="text-[11.5px] text-white/55">
              {route ? `${route.totalPlaces} durak · ${route.totalDays} gün · ${route.totalDistance} km` : 'Rota hesaplanıyor...'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setShowSettings(v => !v)}
            className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-[12.5px] font-semibold hover:bg-white/[0.12]"
          >
            ⚙️ Plan Ayarları
          </button>
          <button
            onClick={handleSaveRoute}
            disabled={!route || stops.length === 0}
            className={`px-3.5 py-2 rounded-xl text-[12.5px] font-bold transition ${
              isSaved
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-purple-600 hover:bg-purple-500 text-white'
            }`}
          >
            {isSaved ? '✓ Kaydedildi' : '🔖 Rotayı Kaydet'}
          </button>
          {onRestart && (
            <button
              onClick={onRestart}
              className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-[12.5px] font-semibold"
            >
              Ana Sayfa
            </button>
          )}
        </div>
      </header>

      {/* TOAST */}
      {savedToast && (
        <div className="px-4 py-2 bg-emerald-500/20 border-b border-emerald-400/30 text-emerald-200 text-[12.5px] font-semibold text-center">
          {savedToast}
        </div>
      )}

      {/* ROTA PARAMETRE PANELİ (Gün sayısı, bütçe, başlangıç noktası, ulaşım) */}
      {showSettings && (
        <div className="flex-shrink-0 px-4 sm:px-6 py-4 bg-[#120d26] border-b border-white/10">
          <div className="max-w-6xl mx-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div>
              <label className="text-[11px] text-white/55 font-semibold block mb-1">Ulaşım Modu</label>
              <select value={mode} onChange={(e) => setMode(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-white/[0.07] border border-white/10 text-[13px]">
                <option value="walking" className="bg-[#120d26]">🚶 Yürüyüş</option>
                <option value="driving" className="bg-[#120d26]">🚗 Araç</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] text-white/55 font-semibold block mb-1">Gün Sayısı</label>
              <select value={maxDays} onChange={(e) => setMaxDays(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl bg-white/[0.07] border border-white/10 text-[13px]">
                {[1,2,3,4,5,6,7].map(d => <option key={d} value={d} className="bg-[#120d26]">{d} Gün</option>)}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-white/55 font-semibold block mb-1">Başlangıç Saati</label>
              <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-white/[0.07] border border-white/10 text-[13px]" />
            </div>
            <div>
              <label className="text-[11px] text-white/55 font-semibold block mb-1">Günlük Süre (saat)</label>
              <input type="number" min={2} max={16} value={maxHours} onChange={(e) => setMaxHours(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl bg-white/[0.07] border border-white/10 text-[13px]" />
            </div>
            <div>
              <label className="text-[11px] text-white/55 font-semibold block mb-1">Bütçe Limiti (TL)</label>
              <input type="number" min={0} placeholder="Limitsiz" value={budgetMax} onChange={(e) => setBudgetMax(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-white/[0.07] border border-white/10 text-[13px] placeholder-white/35" />
            </div>
            <div>
              <label className="text-[11px] text-white/55 font-semibold block mb-1">Başlangıç Noktası</label>
              <button
                onClick={startPoint ? () => setStartPoint(null) : handleUseGpsStart}
                disabled={gpsLoading}
                className="w-full px-3 py-2 rounded-xl bg-purple-500/25 border border-purple-400/40 text-[12px] font-bold truncate"
              >
                {gpsLoading ? 'Konum alınıyor...' : startPoint ? '✕ Konumu Kaldır' : '📍 Konumumdan Başla'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ANA BÖLÜNME: HARİTA + ZAMAN ÇİZELGESİ */}
      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 text-white/70">
          <div className="w-10 h-10 rounded-full border-2 border-purple-400 border-t-transparent animate-spin" />
          <p className="text-[14px] font-semibold">Mesafe, saat ve coğrafi yakınlık optimize ediliyor...</p>
        </div>
      ) : error ? (
        <div className="flex-1 flex flex-col items-center justify-center px-6 text-center gap-3">
          <div className="text-4xl">🧭</div>
          <p className="text-[15px] font-bold">{error}</p>
          <button onClick={onBack} className="px-5 py-2.5 rounded-xl bg-purple-600 font-bold text-[13px]">
            Geri Dön
          </button>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* SOL / ÜST HARİTA */}
          <div className="h-[260px] lg:h-full lg:w-[46%] relative border-b lg:border-b-0 lg:border-r border-white/10 flex-shrink-0">
            <RouteMap
              stops={stops}
              geometry={activeDay?.geometry || route?.geometry}
              mode={mode}
              startPoint={activeDayIdx === 0 ? startPoint : null}
              tileType={tileType}
            />

            {/* Harita katman & mod butonları */}
            <div className="absolute top-3 right-3 z-[500] flex gap-1.5">
              <button
                onClick={() => setMode(m => (m === 'walking' ? 'driving' : 'walking'))}
                className="px-3 py-1.5 rounded-xl bg-black/75 backdrop-blur-md border border-white/15 text-[12px] font-bold"
              >
                {mode === 'walking' ? '🚶 Yürüyüş' : '🚗 Araç'}
              </button>
              <button
                onClick={() => setTileType(t => (t === 'streets' ? 'satellite' : 'streets'))}
                className="px-3 py-1.5 rounded-xl bg-black/75 backdrop-blur-md border border-white/15 text-[12px] font-bold"
              >
                {tileType === 'streets' ? '🛰️ Uydu' : '🗺️ Harita'}
              </button>
            </div>
          </div>

          {/* SAĞ / ALT PROGRAM */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
            {/* GÜN SEKMELERİ */}
            {route?.days?.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {route.days.map((d, idx) => (
                  <button
                    key={d.dayNumber}
                    onClick={() => setActiveDayIdx(idx)}
                    className={`px-4 py-2 rounded-xl text-[13px] font-bold whitespace-nowrap border transition ${
                      idx === activeDayIdx
                        ? 'bg-purple-600 border-purple-400 text-white'
                        : 'bg-white/[0.04] border-white/10 text-white/65'
                    }`}
                  >
                    {d.dayNumber}. Gün ({d.stops.length} durak)
                  </button>
                ))}
              </div>
            )}

            {/* GOOGLE MAPS NAVİGASYON KARTI */}
            {activeDayMapsUrl && (
              <div className="rounded-2xl p-4 border border-emerald-400/35 bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-purple-500/15 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                      GOOGLE MAPS ÇOKLU DURAK ENTEGRASYONU
                    </div>
                    <p className="text-[13px] text-white/80 mt-0.5">
                      {stops.length} durak sıralı olarak hazır · Mobil uygulamada veya webde anında açılır.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <a
                      href={activeDayMapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[13px] transition"
                    >
                      🧭 Google Maps’te Başlat ↗
                    </a>
                    <button
                      onClick={handleCopyMapsLink}
                      className="px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-[12px] font-semibold"
                    >
                      Linki Kopyala
                    </button>
                  </div>
                </div>

                {/* 10'dan fazla durak varsa parçalı Google Maps segmentleri */}
                {activeDay?.googleMapsSegments?.length > 1 && (
                  <div className="flex flex-wrap gap-2 pt-1 border-t border-white/10">
                    {activeDay.googleMapsSegments.map(seg => (
                      <a
                        key={seg.index}
                        href={seg.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11.5px] px-3 py-1 rounded-lg bg-black/35 border border-white/15 text-emerald-200 font-semibold"
                      >
                        Bölüm {seg.index}: {seg.from} → {seg.to} ↗
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* GÜN ÖZET İSTATİSTİKLERİ & BÜTÇE */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <StatBox label="Gezi Süresi" value={fmtDuration(activeDay?.totalDuration ?? route?.totalDuration)} />
              <StatBox label="Ulaşım" value={`${fmtDuration(activeDay?.totalTravelTime ?? route?.totalTravelTime)} · ${activeDay?.totalDistance ?? route?.totalDistance} km`} />
              <StatBox label="Tahmini Bütçe (Yetişkin)" value={`${activeDay?.budget?.adult ?? route?.totalBudget?.adult ?? 0} TL`} />
              <StatBox label="Öğrenci Bütçesi" value={`${activeDay?.budget?.student ?? route?.totalBudget?.student ?? 0} TL`} />
            </div>

            {route?.budgetDroppedCount > 0 && (
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/30 text-[12px] text-amber-200">
                ℹ️ Bütçe limitin ({budgetMax} TL) nedeniyle {route.budgetDroppedCount} durak plan dışında bırakıldı.
              </div>
            )}

            {/* SABAH / ÖĞLE / AKŞAM PROGRAMI */}
            <div className="space-y-6">
              {(['morning', 'afternoon', 'evening']).map(periodKey => {
                const items = groupedPeriods[periodKey]
                if (!items || items.length === 0) return null
                const pm = PERIOD_META[periodKey]
                return (
                  <div key={periodKey} className="space-y-2.5">
                    <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                      <h3 className={`text-[14px] font-extrabold flex items-center gap-2 ${pm.color}`}>
                        <span>{pm.icon}</span>
                        <span>{pm.label}</span>
                      </h3>
                      <span className="text-[11px] text-white/45">{pm.range}</span>
                    </div>

                    <div className="space-y-3">
                      {items.map(stop => {
                        const cat = getCategoryMeta(stop.category)
                        const singleMaps = `https://www.google.com/maps/dir/?api=1&destination=${stop.lat},${stop.lng}&travelmode=${mode}`
                        return (
                          <div
                            key={`${stop.id}-${stop._stopNumber}`}
                            className="rounded-2xl p-3.5 bg-white/[0.04] border border-white/10 hover:border-purple-400/40 transition"
                          >
                            {stop.travelTimeFromPrev > 0 && (
                              <div className="text-[11px] text-purple-300 font-semibold mb-2">
                                ↓ {mode === 'driving' ? '🚗' : '🚶'} {stop.travelTimeFromPrev} dk ({stop.distanceFromPrev} km) ulaşım
                              </div>
                            )}

                            <div className="flex gap-3">
                              <div className="w-8 h-8 rounded-full bg-purple-600 text-white font-extrabold text-[13px] flex items-center justify-center flex-shrink-0">
                                {stop._stopNumber}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <button
                                    onClick={() => onOpenPlace?.(stop, city?.name || stop.cityName)}
                                    className="text-[15px] font-bold text-white hover:text-purple-300 text-left"
                                  >
                                    {stop.name}
                                  </button>
                                  <span className="text-[12px] font-mono font-bold text-emerald-300">
                                    {stop.scheduledStart} – {stop.scheduledEnd}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 mt-1 text-[11.5px] text-white/60">
                                  <span>{cat.emoji} {cat.label}</span>
                                  <span>· ⏱ {stop.duration} dk</span>
                                  {stop.district && <span>· {stop.district}</span>}
                                  {stop.price?.adult && <span>· {stop.price.adult}</span>}
                                </div>

                                {stop.wouldMissClose && (
                                  <p className="text-[11.5px] text-amber-300 mt-1.5">
                                    ⚠️ Kapanış saatine ({stop.closeTime}) dikkat et — başlangıç saatini erkene çekebilirsin.
                                  </p>
                                )}

                                <div className="flex flex-wrap gap-2 mt-3">
                                  <a
                                    href={singleMaps}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-[11.5px] font-bold"
                                  >
                                    📍 Yol Tarifi ↗
                                  </a>
                                  <button
                                    onClick={() => onOpenPlace?.(stop, city?.name || stop.cityName)}
                                    className="px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/10 text-white/80 text-[11.5px] font-semibold"
                                  >
                                    Detaylar
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function StatBox({ label, value }) {
  return (
    <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
      <div className="text-[10.5px] text-white/50 font-semibold">{label}</div>
      <div className="text-[13.5px] font-extrabold text-white mt-0.5 truncate">{value}</div>
    </div>
  )
}
