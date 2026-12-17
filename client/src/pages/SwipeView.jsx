import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import PremiumCard from '../components/PremiumCard'
import PlaceDetailPage from './PlaceDetailPage'
import Modal from '../components/Modal'
import FilterPanel from '../components/FilterPanel'
import useSwipe from '../hooks/useSwipe'
import { enrichPlaces } from '../lib/enrichPlaces'
import { useApp } from '../context/AppContext'

const EXIT_MS = 340
const HINT_KEY = 'travelswipe.hintSeen.v1'

/* Lazy-load image-search queries once per session */
let _queriesPromise = null
function loadImageQueries() {
  if (_queriesPromise) return _queriesPromise
  _queriesPromise = fetch('/api/image-queries')
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
  return _queriesPromise
}

// İki listeyi sırayla karıştırır (events öne — zaman duyarlı kart hemen görünsün)
function interleave(a, b) {
  const out = []
  const len = Math.max(a.length, b.length)
  for (let i = 0; i < len; i++) {
    if (i < a.length) out.push(a[i])
    if (i < b.length) out.push(b[i])
  }
  return out
}

function formatTripRange(tripDates) {
  if (!tripDates?.start || !tripDates?.end) return ''
  const opts = { day: 'numeric', month: 'short' }
  const s = new Date(tripDates.start).toLocaleDateString('tr-TR', opts)
  const e = new Date(tripDates.end).toLocaleDateString('tr-TR', opts)
  const days = tripDates.days || 1
  return `${s} – ${e} · ${days} gün`
}

function prioritize(places, interests) {
  if (!interests?.length) return places
  const set = new Set(interests)
  return [...places]
    .map((p, i) => {
      const tags = Array.isArray(p.tags) ? p.tags : []
      const score = tags.reduce((s, t) => s + (set.has(t) ? 1 : 0), 0)
      return { p, score, i, rating: Number(p.rating) || 0 }
    })
    .sort((a, b) => b.score - a.score || b.rating - a.rating || a.i - b.i)
    .map((x) => x.p)
}

function CardSkeleton() {
  return (
    <div className="absolute inset-0 flex items-center justify-center px-4">
      <div
        className="w-full max-w-sm rounded-[28px] overflow-hidden shadow-card bg-dark-card relative"
        style={{ height: '70vh', maxHeight: '540px' }}
      >
        <div className="skeleton w-full h-3/5" />
        <div className="absolute inset-x-0 top-[60%] h-px bg-white/[0.04]" />
        <div className="p-5 space-y-3">
          <div className="skeleton h-3 w-20 rounded-md" />
          <div className="skeleton h-6 w-3/4 rounded-lg" />
          <div className="skeleton h-3 w-full rounded-md" />
          <div className="skeleton h-3 w-4/5 rounded-md" />
          <div className="flex gap-2 pt-2">
            <div className="skeleton h-9 flex-1 rounded-2xl" />
            <div className="skeleton h-9 flex-1 rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  )
}

export default function SwipeView({ city, filters, setFilters, userInterests = [], mode = 'tour', onModeChange, tripDates = null, onComplete, onBack }) {
  const { favPlaces, favEvents, toggleCollection, addToLikedPool } = useApp()
  const [places, setPlaces] = useState([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [likedPlaces, setLikedPlaces] = useState([])
  const [history, setHistory] = useState([])
  const [showFilters, setShowFilters] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [exitDir, setExitDir] = useState(null)
  const [showHint, setShowHint] = useState(false)
  const [toast, setToast] = useState(null)
  const [detailPlace, setDetailPlace] = useState(null) // PlaceDetailPage (info butonu için)
  const [kisacaOpen, setKisacaOpen] = useState(false)
  const [kisacaPlace, setKisacaPlace] = useState(null) // Modal popup (Kısaca butonu için)
  const cardShownAtRef = useRef(Date.now())
  const swipeEventsRef = useRef([])

  const onCompleteRef = useRef(onComplete)
  useEffect(() => { onCompleteRef.current = onComplete }, [onComplete])

  const interestKey = useMemo(
    () => [...(userInterests || [])].sort().join(','),
    [userInterests]
  )

  useEffect(() => {
    const ctrl = new AbortController()
    setLoading(true)
    setError(false)

    // Etkinlik tarih aralığı: tripDates varsa onu kullan, yoksa bugün+30 gün
    const evParams = new URLSearchParams()
    if (tripDates?.start) {
      const startOfDay = new Date(tripDates.start)
      startOfDay.setHours(0, 0, 0, 0)
      evParams.set('from', startOfDay.toISOString())
    } else {
      evParams.set('from', new Date().toISOString())
    }
    if (tripDates?.end) {
      const endOfDay = new Date(tripDates.end)
      endOfDay.setHours(23, 59, 59, 999)
      evParams.set('to', endOfDay.toISOString())
    } else {
      evParams.set('to', new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString())
    }

    if (mode === 'today') {
      // Karışık: yerler + etkinlikler birlikte (referans: Etkinlik + Rota Önerisi)
      Promise.all([
        fetch(`/api/places/${city.id}`, { signal: ctrl.signal })
          .then((res) => res.ok ? res.json() : { places: [] })
          .catch(() => ({ places: [] })),
        fetch(`/api/events/${city.id}?${evParams}`, { signal: ctrl.signal })
          .then((res) => res.ok ? res.json() : { events: [] }),
      ])
        .then(([placesData, evData]) => {
          const placesList = Array.isArray(placesData?.places) ? placesData.places : []
          const eventsList = Array.isArray(evData?.events) ? evData.events : []
          // Etkinlik+yer alternatifle dizilsin — kullanıcı tek tip görmesin
          const merged = interleave(eventsList, placesList)
          setPlaces(merged)
          setCurrentIndex(0)
          setLikedPlaces([])
          setHistory([])
          setExitDir(null)
          setLoading(false)
        })
        .catch((err) => {
          if (err.name === 'AbortError') return
          setError(true)
          setLoading(false)
        })
    } else {
      // Klasik gezi modu — yerler + (varsa) seçili tarih aralığındaki etkinlikler
      const params = new URLSearchParams()
      if (filters.category !== 'all') params.set('category', filters.category)
      params.set('maxPrice', filters.maxPrice)

      const eventsPromise = tripDates
        ? fetch(`/api/events/${city.id}?${evParams}`, { signal: ctrl.signal })
            .then((res) => res.ok ? res.json() : { events: [] })
            .catch(() => ({ events: [] }))
        : Promise.resolve({ events: [] })

      Promise.all([
        fetch(`/api/places/${city.id}?${params}`, { signal: ctrl.signal })
          .then((res) => { if (!res.ok) throw new Error('fetch_failed'); return res.json() }),
        eventsPromise,
        loadImageQueries(),
      ])
        .then(async ([data, evData, queries]) => {
          const list = Array.isArray(data?.places) ? data.places : []
          const sorted = prioritize(list, interestKey ? interestKey.split(',') : [])
          const eventsList = Array.isArray(evData?.events) ? evData.events : []
          // Etkinlikler en başa (zaman duyarlı), arkasından yerler
          const merged = eventsList.length > 0 ? interleave(eventsList, sorted) : sorted
          setPlaces(merged)
          setCurrentIndex(0)
          setLikedPlaces([])
          setHistory([])
          setExitDir(null)
          setLoading(false)

          // Sadece yerler için görsel zenginleştir (etkinliklerin zaten görseli var)
          const placesOnly = merged.filter((x) => !x.startsAt)
          const enriched = await enrichPlaces(placesOnly, queries)
          if (ctrl.signal.aborted) return
          // Geri yerleştir: id'ye göre eşleştir
          const enrichedById = new Map(enriched.map((e) => [e.id, e]))
          setPlaces((prev) => prev.map((p) => enrichedById.get(p.id) || p))
        })
        .catch((err) => {
          if (err.name === 'AbortError') return
          setError(true)
          setLoading(false)
        })
    }

    return () => ctrl.abort()
  }, [city.id, filters.category, filters.maxPrice, interestKey, mode, tripDates?.start, tripDates?.end])

  useEffect(() => {
    if (loading || places.length === 0) return
    try {
      if (!localStorage.getItem(HINT_KEY)) setShowHint(true)
    } catch { /* private mode */ }
  }, [loading, places.length])

  const dismissHint = useCallback(() => {
    setShowHint(false)
    try { localStorage.setItem(HINT_KEY, '1') } catch { /* noop */ }
  }, [])

  const total = places.length
  const currentPlace = places[currentIndex]
  const nextPlace = places[currentIndex + 1]
  const nextNextPlace = places[currentIndex + 2]
  const isFinished = total > 0 && currentIndex >= total
  const canUndo = history.length > 0 && !isFinished && !exitDir

  useEffect(() => {
    cardShownAtRef.current = Date.now()
  }, [currentIndex])

  const commitDecision = useCallback((liked) => {
    const decisionMs = Math.max(200, Date.now() - (cardShownAtRef.current || Date.now()))
    if (currentPlace) {
      swipeEventsRef.current.push({
        placeId: currentPlace.id,
        action: liked ? 'like' : 'skip',
        decisionMs,
      })
    }
    setHistory((h) => [...h, { index: currentIndex, liked }])
    if (liked && currentPlace) {
      setLikedPlaces((prev) => [...prev, currentPlace])
      if (!currentPlace.startsAt) addToLikedPool(currentPlace.id)
    }
    setCurrentIndex((i) => i + 1)
    setExitDir(null)
  }, [currentIndex, currentPlace, addToLikedPool])

  const triggerExit = useCallback((dir) => {
    if (exitDir || !currentPlace) return
    if (showHint) dismissHint()
    setExitDir(dir)
    setTimeout(() => commitDecision(dir === 'right'), EXIT_MS)
  }, [exitDir, currentPlace, showHint, dismissHint, commitDecision])

  const handleSwipeLeft = useCallback(() => triggerExit('left'), [triggerExit])
  const handleSwipeRight = useCallback(() => triggerExit('right'), [triggerExit])

  const swipe = useSwipe(handleSwipeLeft, handleSwipeRight)

  const handleUndo = useCallback(() => {
    if (!history.length || exitDir) return
    const last = history[history.length - 1]
    if (last.liked) setLikedPlaces((prev) => prev.slice(0, -1))
    setCurrentIndex(last.index)
    setHistory((h) => h.slice(0, -1))
    setToast('Geri alındı')
  }, [history, exitDir])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 1400)
    return () => clearTimeout(t)
  }, [toast])

  useEffect(() => {
    if (!isFinished) return
    const t = setTimeout(() => onCompleteRef.current?.(likedPlaces), 1200)
    return () => clearTimeout(t)
  }, [isFinished, likedPlaces])

  if (loading) {
    return (
      <div className="h-full flex flex-col bg-luxury bg-noise">
        <div className="px-4 pt-4 pb-2 flex items-center justify-between">
          <div className="skeleton w-9 h-9 rounded-xl" />
          <div className="space-y-1.5 flex flex-col items-center">
            <div className="skeleton w-28 h-3.5 rounded-md" />
            <div className="skeleton w-12 h-2 rounded-md" />
          </div>
          <div className="skeleton w-9 h-9 rounded-xl" />
        </div>
        <div className="px-4 mb-2">
          <div className="skeleton h-[3px] rounded-full" />
        </div>
        <div className="flex-1 relative overflow-hidden">
          <CardSkeleton />
        </div>
        <div className="flex justify-center items-center gap-5 pb-8 pt-3">
          <div className="skeleton w-14 h-14 rounded-full" />
          <div className="skeleton w-10 h-10 rounded-full" />
          <div className="skeleton w-14 h-14 rounded-full" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="h-full flex flex-col items-center justify-center px-6 text-center bg-luxury bg-noise">
        <div className="text-5xl mb-4">⚠️</div>
        <h3 className="t-title text-white mb-2">{mode === 'today' ? 'Etkinlikler yüklenemedi' : 'Mekanlar yüklenemedi'}</h3>
        <p className="text-light-muted t-body mb-6 max-w-[280px]">
          Sunucuya bağlanılamadı. Lütfen tekrar dene.
        </p>
        <div className="flex gap-3">
          <button onClick={onBack}
            className="bg-dark-card border border-white/[0.08] text-white font-medium px-6 py-2.5 rounded-2xl tap-bounce">
            Geri Dön
          </button>
          <button onClick={() => setError(false)}
            className="bg-primary text-white font-semibold px-6 py-2.5 rounded-2xl shadow-floating tap-bounce">
            Tekrar Dene
          </button>
        </div>
      </div>
    )
  }

  const progress = total > 0 ? (Math.min(currentIndex, total) / total) * 100 : 0
  const dragMag = Math.min(Math.abs(swipe.offset.x), 240)
  const dragRatio = dragMag / 240
  const peekScale = 0.94 + dragRatio * 0.05
  const peekOpacity = 0.42 + dragRatio * 0.45
  const peekTranslate = 12 - dragRatio * 10
  const peekBlur = 8 - dragRatio * 8

  return (
    <div className="h-full flex flex-col relative bg-luxury bg-noise overflow-hidden">
      {/* Top bar — geri butonu + mode toggle + bell */}
      <div className="flex items-center justify-between px-5 pt-5 pb-3 z-20 gap-3">
        {/* GERİ BUTONU — net ok ikonu + brand */}
        <button onClick={onBack} aria-label="Geri"
          className="flex items-center gap-2 active:scale-95 transition flex-shrink-0">
          <span className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md border border-white/15 text-white flex items-center justify-center"
                style={{ boxShadow: '0 4px 14px -4px rgba(0,0,0,0.4)' }}>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </span>
          <span className="text-[15px] font-bold tracking-tight hidden sm:flex">
            <span className="text-white">Travel</span>
            <span className="text-purple-400">Swipe</span>
          </span>
        </button>

        {/* Mode toggle: Tatil (Tour) / Bugün (Events) */}
        <div className="flex bg-white/[0.06] backdrop-blur-md border border-white/10 rounded-full p-0.5">
          <button
            onClick={() => onModeChange?.('tour')}
            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all ${
              mode === 'tour'
                ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-md shadow-purple-500/30'
                : 'text-white/60'
            }`}
          >
            ✈️ Tatil
          </button>
          <button
            onClick={() => onModeChange?.('today')}
            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all ${
              mode === 'today'
                ? 'bg-gradient-to-r from-amber-500 to-pink-500 text-white shadow-md shadow-amber-500/30'
                : 'text-white/60'
            }`}
          >
            🎟️ Bugün
          </button>
        </div>

        <button onClick={() => setShowFilters(true)} aria-label="Filtreler / Bildirimler"
          className="relative p-2 rounded-xl text-white hover:bg-white/[0.06] tap-bounce flex-shrink-0">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-secondary"
            style={{ boxShadow: '0 0 8px rgba(231,76,60,0.7)' }} />
        </button>
      </div>

      {/* Tarih aralığı rozeti */}
      {tripDates && (
        <div className="px-4 mb-2 z-20 flex justify-center">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-semibold text-purple-200 border border-purple-400/25"
               style={{ background: 'linear-gradient(135deg, rgba(168,85,247,0.18) 0%, rgba(59,130,246,0.10) 100%)' }}>
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
            {formatTripRange(tripDates)}
          </div>
        </div>
      )}

      {/* Progress bar — 4-segment cinematic */}
      <div className="px-4 mb-2 z-20 flex gap-1.5">
        {[0, 1, 2, 3].map((i) => {
          const segP = total > 0 ? Math.min(Math.max((progress / 100) * 4 - i, 0), 1) : 0
          return (
            <div key={i} className="flex-1 h-[3px] bg-white/[0.05] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${segP * 100}%`,
                  background: 'linear-gradient(90deg, #4F8CFF 0%, #27AE60 100%)',
                  boxShadow: segP > 0 ? '0 0 10px rgba(79, 140, 255, 0.55)' : 'none',
                }}
              />
            </div>
          )
        })}
      </div>

      {/* Card stage — kart ortada */}
      <div className="flex-1 relative overflow-hidden flex items-center justify-center">
        {isFinished ? (
          <div className="h-full flex flex-col items-center justify-center px-8 text-center animate-fade-in-up">
            <div className="text-6xl mb-5">{likedPlaces.length > 0 ? '🎉' : '🧭'}</div>
            <h3 className="t-display text-white mb-2">
              {likedPlaces.length > 0
                ? `${likedPlaces.length} ${mode === 'today' ? 'etkinlik' : 'yer'} beğendin!`
                : 'Henüz favori yok'}
            </h3>
            <p className="text-light-muted t-body max-w-[280px]">
              {likedPlaces.length > 0
                ? 'Birazdan rotanı oluşturuyoruz...'
                : (mode === 'today'
                    ? 'Filtreleri biraz gevşetip tekrar dene — sana göre etkinlikler var.'
                    : 'Filtreleri biraz gevşetip tekrar dene — sana göre yerler var.')}
            </p>
            {likedPlaces.length === 0 && (
              <button onClick={() => setShowFilters(true)}
                className="mt-6 bg-primary text-white font-semibold px-6 py-3 rounded-2xl shadow-floating tap-bounce tap-lift">
                Filtreleri Değiştir
              </button>
            )}
          </div>
        ) : currentPlace ? (
          <>
            {/* Peek card layer 2 — deeper, more blurred, slight horizontal offset */}
            {nextNextPlace && (
              <div className="absolute inset-0 flex items-center justify-center px-4 pointer-events-none">
                <div
                  className="w-full max-w-sm rounded-[28px] overflow-hidden bg-dark-card border border-white/[0.04]"
                  style={{
                    height: '70vh',
                    maxHeight: '540px',
                    transform: 'scale(0.88) translate(8px, 22px)',
                    opacity: 0.32,
                    filter: 'blur(14px)',
                    boxShadow: '0 30px 60px -24px rgba(0,0,0,0.6)',
                  }}
                >
                  <img src={nextNextPlace.image} alt="" aria-hidden="true"
                    className="w-full h-full object-cover opacity-70" draggable={false} />
                </div>
              </div>
            )}

            {/* Peek card layer 1 — drag-reactive depth */}
            {nextPlace && (
              <div className="absolute inset-0 flex items-center justify-center px-4 pointer-events-none">
                <div
                  className="w-full max-w-sm rounded-[28px] overflow-hidden shadow-card bg-dark-card border border-white/[0.06]"
                  style={{
                    height: '70vh',
                    maxHeight: '540px',
                    transform: `scale(${peekScale}) translateY(${peekTranslate}px)`,
                    opacity: peekOpacity,
                    filter: `blur(${peekBlur}px)`,
                    transition: swipe.isDragging
                      ? 'none'
                      : 'transform 0.36s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.3s, filter 0.3s',
                  }}
                >
                  <img src={nextPlace.image} alt="" aria-hidden="true"
                    className="w-full h-full object-cover opacity-80" draggable={false} />
                </div>
              </div>
            )}

            <PremiumCard
              key={currentPlace.id}
              place={currentPlace}
              cityName={city.name}
              allPlaces={places}
              cardStyle={swipe.cardStyle}
              swipeDirection={swipe.swipeDirection}
              exitDir={exitDir}
              offset={swipe.offset}
              handlers={swipe.handlers}
              onLikeShortcut={() => triggerExit('right')}
              onShowDetail={(p) => setDetailPlace(p)}
            />

            {/* Onboarding hint */}
            {showHint && !exitDir && (
              <button
                onClick={dismissHint}
                className="absolute inset-0 z-30 flex items-center justify-center bg-black/45 backdrop-blur-[3px] animate-fade-in"
                aria-label="İpucunu kapat"
              >
                <div className="glass rounded-3xl px-7 py-6 max-w-[300px] text-center">
                  <div className="text-3xl mb-3 inline-block animate-hint-swipe">👉</div>
                  <p className="text-white t-title mb-1.5">
                    Sağa kaydır → beğen
                  </p>
                  <p className="text-light-muted t-body">
                    Sola kaydır → geç. Klavye okuyla da deneyebilirsin.
                  </p>
                  <p className="text-white/40 t-micro mt-4">Anladım</p>
                </div>
              </button>
            )}
          </>
        ) : (
          <div className="h-full flex items-center justify-center text-light-muted t-body">Mekan bulunamadı.</div>
        )}

        {/* Undo toast */}
        {toast && (
          <div className="absolute left-1/2 bottom-6 z-30 glass-row text-white t-caption font-medium px-4 py-2 rounded-full shadow-toast border border-white/[0.10] animate-toast-in">
            ↶ {toast}
          </div>
        )}

      </div>

      {/* CTA bar — sits between card and actions, animates in/out */}
      {!isFinished && (
        <div
          className={`relative z-20 overflow-hidden transition-all duration-[400ms] ${
            likedPlaces.length > 0 ? 'max-h-[64px] opacity-100' : 'max-h-0 opacity-0'
          }`}
          style={{ transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }}
        >
          <div className="flex justify-center px-4 pt-2 pb-1">
            <button
              onClick={() => onComplete(likedPlaces)}
              aria-label={`Rotayı oluştur, ${likedPlaces.length} yer seçildi`}
              className="group flex items-center gap-3 pl-5 pr-1.5 py-1.5 rounded-full text-white font-semibold tap-bounce tap-lift overflow-hidden"
              style={{
                background: 'linear-gradient(180deg, #2B5A8F 0%, #1E3A5F 100%)',
                boxShadow:
                  '0 14px 32px -12px rgba(43, 90, 143, 0.55), 0 2px 8px -2px rgba(0,0,0,0.35), inset 0 1px 0 0 rgba(255,255,255,0.10)',
              }}
            >
              <span className="relative flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                </svg>
                <span className="text-[12.5px] tracking-tight">Rotayı Oluştur</span>
              </span>

              <span className="relative flex items-center gap-1 bg-white/15 rounded-full pl-2 pr-1.5 py-1">
                <span className="text-[11px] font-bold leading-none tabular-nums">{likedPlaces.length}</span>
                <svg className="w-3 h-3 transition-transform duration-300 group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Action bar — detay sayfası açıkken gizle (referansta yok) */}
      {!isFinished && currentPlace && !detailPlace && (
        <div className="actions flex justify-center items-center gap-4 mt-auto pt-2 pb-2 z-20">

          {/* GERİ AL — sarı/amber, küçük (önceki karta dön) */}
          <button
            onClick={handleUndo}
            disabled={!canUndo}
            aria-label="Geri al — önceki karta dön"
            title="Önceki karta dön"
            className="w-[52px] h-[52px] rounded-full flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed active:scale-90 hover:scale-105 transition-transform"
            style={{
              background: canUndo
                ? 'linear-gradient(180deg, #FBBF24 0%, #D97706 100%)'
                : 'linear-gradient(180deg, #4B5563 0%, #374151 100%)',
              boxShadow: canUndo
                ? '0 0 0 3px rgba(245,158,11,0.18), 0 10px 22px -6px rgba(245,158,11,0.50), 0 0 20px -2px rgba(245,158,11,0.40), inset 0 1px 0 rgba(255,255,255,0.20)'
                : '0 4px 10px -3px rgba(0,0,0,0.4)',
            }}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 7v6h6" />
              <path d="M3 13a9 9 0 1 0 3-7.7L3 8" />
            </svg>
          </button>

          {/* GEÇ — kırmızı X */}
          <button
            onClick={() => triggerExit('left')}
            disabled={!!exitDir}
            aria-label="Geç"
            className="w-[68px] h-[68px] rounded-full flex items-center justify-center disabled:opacity-50 active:scale-90 hover:scale-105 transition-transform"
            style={{
              background: 'linear-gradient(180deg, #FF5A4D 0%, #DC2626 100%)',
              boxShadow:
                '0 0 0 4px rgba(220,38,38,0.18), 0 14px 32px -8px rgba(220,38,38,0.55), 0 0 28px -2px rgba(220,38,38,0.5), inset 0 1px 0 rgba(255,255,255,0.22)',
            }}
          >
            <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          {/* FAVORİ — sonra incelemek için kaydet */}
          <button
            onClick={() => {
              if (!currentPlace) return
              const isEv = !!currentPlace.startsAt
              toggleCollection(isEv ? 'event' : 'place', currentPlace.id)
              setToast('Favoriler güncellendi')
            }}
            disabled={!!exitDir}
            aria-label="Favorilere ekle"
            title="Daha sonra incelemek için favorilere ekle"
            className="w-[52px] h-[52px] rounded-full flex items-center justify-center disabled:opacity-30 active:scale-90 hover:scale-105 transition-transform"
            style={{
              background: (currentPlace?.startsAt ? favEvents : favPlaces).some(id => String(id) === String(currentPlace?.id))
                ? 'linear-gradient(180deg, #EC4899 0%, #BE185D 100%)'
                : 'linear-gradient(180deg, #6B21A8 0%, #4C1D95 100%)',
              boxShadow: '0 0 0 3px rgba(236,72,153,0.18), 0 10px 22px -6px rgba(236,72,153,0.45)',
            }}
          >
            <svg className="w-5 h-5" fill={(currentPlace?.startsAt ? favEvents : favPlaces).some(id => String(id) === String(currentPlace?.id)) ? 'white' : 'none'} viewBox="0 0 24 24" stroke="white" strokeWidth={2.4}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
            </svg>
          </button>

          {/* BİLGİ — orta, mavi → tam ekran detay sayfasını açar */}
          <button
            onClick={() => currentPlace && setDetailPlace(currentPlace)}
            onContextMenu={(e) => { e.preventDefault(); handleUndo() }}
            disabled={!!exitDir}
            aria-label="Bilgi / Detayları gör"
            title="Detayları gör (sağ tıkla: geri al)"
            className="w-[52px] h-[52px] rounded-full flex items-center justify-center disabled:opacity-30 active:scale-90 hover:scale-105 transition-transform"
            style={{
              background: 'linear-gradient(180deg, #60A5FA 0%, #3B82F6 100%)',
              boxShadow: '0 0 0 3px rgba(59,130,246,0.18), 0 10px 22px -6px rgba(59,130,246,0.5), 0 0 20px -2px rgba(59,130,246,0.4), inset 0 1px 0 rgba(255,255,255,0.20)',
            }}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 16v-4M12 8h.01" />
            </svg>
          </button>

          {/* BEĞEN — yeşil kalp */}
          <button
            onClick={() => triggerExit('right')}
            disabled={!!exitDir}
            aria-label="Beğen"
            className="w-[68px] h-[68px] rounded-full flex items-center justify-center disabled:opacity-50 active:scale-90 hover:scale-105 transition-transform"
            style={{
              background: 'linear-gradient(180deg, #34D399 0%, #10B981 100%)',
              boxShadow:
                '0 0 0 4px rgba(16,185,129,0.18), 0 14px 32px -8px rgba(16,185,129,0.55), 0 0 28px -2px rgba(16,185,129,0.5), inset 0 1px 0 rgba(255,255,255,0.22)',
            }}
          >
            <svg className="w-7 h-7" fill="white" viewBox="0 0 24 24">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          </button>
        </div>
      )}

      {/* Bottom Nav — detay sayfası açıkken gizle */}
      {!detailPlace && (
      <div className="flex justify-around items-center pt-3 pb-5 px-2 border-t border-white/[0.05] bg-dark-card/40 backdrop-blur-xl z-20">
        <NavItem
          active
          label="Keşfet"
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <circle cx="12" cy="12" r="10" />
              <polygon points="16,8 14,14 8,16 10,10" fill="currentColor" />
            </svg>
          }
        />
        <NavItem
          label="Beğenilenler"
          badge={likedPlaces.length || null}
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 016.364 0L12 7.636l1.318-1.318a4.5 4.5 0 116.364 6.364L12 20.364l-7.682-7.682a4.5 4.5 0 010-6.364z" />
            </svg>
          }
        />
        <NavItem
          label="Rotalarım"
          onClick={() => likedPlaces.length > 0 && onComplete(likedPlaces)}
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          }
        />
        <NavItem
          label="Profil"
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          }
        />
      </div>
      )}

      {showFilters && <FilterPanel filters={filters} setFilters={setFilters} onClose={() => setShowFilters(false)} />}

      {/* DETAY SAYFASI — info butonu için tam ekran (PlaceDetailPage) */}
      {detailPlace && (
        <PlaceDetailPage
          place={detailPlace}
          cityName={city.name}
          onBack={() => setDetailPlace(null)}
          onAddToRoute={(p) => {
            setLikedPlaces((prev) => prev.find(x => x.id === p.id) ? prev : [...prev, p])
            setToast('Rotaya eklendi ✓')
          }}
        />
      )}

      {/* KISACA MODAL — basit centered popup (spec) */}
      <Modal
        open={kisacaOpen}
        onClose={() => setKisacaOpen(false)}
        title={kisacaPlace?.name}
        description={kisacaPlace?.story || kisacaPlace?.description || kisacaPlace?.subtitle || 'Bu yer hakkında bilgi yok.'}
      />
    </div>
  )
}

function NavItem({ icon, label, active, badge, onClick }) {
  return (
    <button
      onClick={onClick}
      className="relative flex flex-col items-center gap-1 py-1 px-3 transition-all tap-bounce"
    >
      <div className={active ? 'text-primary-light' : 'text-light-muted/70'}>
        {icon}
        {badge != null && (
          <span className="absolute top-0 right-1.5 min-w-[16px] h-4 rounded-full bg-secondary text-white text-[9px] font-bold flex items-center justify-center px-1">
            {badge}
          </span>
        )}
      </div>
      <span className={`text-[10px] font-semibold ${active ? 'text-primary-light' : 'text-light-muted/70'}`}>
        {label}
      </span>
      {active && (
        <span className="absolute -bottom-0.5 w-1 h-1 rounded-full bg-primary-light" style={{ boxShadow: '0 0 8px rgba(79, 140, 255, 0.8)' }} />
      )}
    </button>
  )
}
