import { useEffect, useMemo, useRef, useState } from 'react'
import useInView from '../hooks/useInView'
import Sidebar from '../components/Sidebar'
import PlaceDetailPage from './PlaceDetailPage'
import {
  toggleFavoritePlace,
  isPlaceFavorited,
  addToLikedPool,
  readJSON,
  writeJSON,
  KEYS,
  scheduleUserSync,
} from '../lib/storage'

/* ============================================================
   ŞEHİR DETAY — Hero + 3 stat + etkinlikler + önerilen rotalar
   Referans: sağ-üst ekran (Konya)
   ============================================================ */

const CATEGORY_VIBES = {
  concert:     { label: 'Konser',    accent: '#A855F7', bg: 'rgba(168,85,247,0.18)',  border: 'rgba(168,85,247,0.45)',  emoji: '🎤' },
  workshop:    { label: 'Workshop',  accent: '#F59E0B', bg: 'rgba(245,158,11,0.18)',  border: 'rgba(245,158,11,0.45)',  emoji: '🎨' },
  festival:    { label: 'Festival',  accent: '#EC4899', bg: 'rgba(236,72,153,0.18)',  border: 'rgba(236,72,153,0.45)',  emoji: '🎉' },
  exhibition:  { label: 'Sergi',     accent: '#3B82F6', bg: 'rgba(59,130,246,0.18)',  border: 'rgba(59,130,246,0.45)',  emoji: '🖼️' },
  performance: { label: 'Gösteri',   accent: '#06B6D4', bg: 'rgba(6,182,212,0.18)',   border: 'rgba(6,182,212,0.45)',   emoji: '🎭' },
  sports:      { label: 'Spor',      accent: '#10B981', bg: 'rgba(16,185,129,0.18)',  border: 'rgba(16,185,129,0.45)',  emoji: '🏃' },
  cinema:      { label: 'Sinema',    accent: '#6366F1', bg: 'rgba(99,102,241,0.18)',  border: 'rgba(99,102,241,0.45)',  emoji: '🎬' },
  comedy:      { label: 'Komedi',    accent: '#EF4444', bg: 'rgba(239,68,68,0.18)',   border: 'rgba(239,68,68,0.45)',   emoji: '😄' },
}

const TR_MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']

function formatDay(iso) {
  const d = new Date(iso); if (Number.isNaN(d.getTime())) return ''
  const today = new Date()
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  if (sameDay(d, today)) return 'Bugün'
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1)
  if (sameDay(d, tomorrow)) return 'Yarın'
  return `${d.getDate()} ${TR_MONTHS[d.getMonth()]}`
}
function formatTime(iso) {
  const d = new Date(iso); if (Number.isNaN(d.getTime())) return ''
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

// Şehre özgü "Neden Gitmelisin?" — 3 görselli sebep
const WHY_VISIT = {
  istanbul: [
    { icon: '🏛️', title: 'Eşsiz Bir Tarih',  desc: 'Binlerce yıllık geçmişiyle medeniyetlere ev sahipliği yaptı.', image: '/istanbul/tarih.jpg',   accent: '#A855F7' },
    { icon: '📷', title: 'Muhteşem Manzara', desc: 'Boğaz manzarası, tarihi yapılar ve büyüleyici sokaklar.',     image: '/istanbul/manzara.jpg', accent: '#EC4899' },
    { icon: '🍴', title: 'Lezzet Durağı',    desc: 'Dünyaca ünlü mutfağıyla damaklarda iz bırakır.',               image: '/istanbul/lezzet.jpg',  accent: '#F59E0B' },
  ],
  konya: [
    { icon: '🕌', title: 'Maneviyatın Kalbi', desc: 'Mevlana ve Sufi geleneğinin doğduğu kutsal şehir.', image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Mevlana_M%C3%BCzesi_02.jpg?width=600', accent: '#A855F7' },
    { icon: '📜', title: 'Selçuklu Mirası',   desc: 'Anadolu Selçuklu medeniyetinin başkentliği.',       image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Karatay_Medresesi.jpg?width=600',         accent: '#EC4899' },
    { icon: '🍽️', title: 'Yöresel Lezzetler', desc: 'Etliekmek, fırın kebabı ve tatlılarıyla ünlü.',     image: 'https://images.unsplash.com/photo-1551632811-561732d1e306?w=600&q=80',                       accent: '#F59E0B' },
  ],
  default: [
    { icon: '✨', title: 'Eşsiz Bir Deneyim',  desc: 'Şehrin ruhunu yansıtan unutulmaz anılar.',     image: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=600&q=80', accent: '#A855F7' },
    { icon: '📷', title: 'Muhteşem Manzara',   desc: 'Fotoğraf için iz bırakacak görsel zenginlik.', image: 'https://images.unsplash.com/photo-1483728642387-6c3bdd6c93e5?w=600&q=80', accent: '#EC4899' },
    { icon: '🍴', title: 'Lezzet Durağı',      desc: 'Yöresel mutfağın özgün tatlarını dene.',       image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=600&q=80', accent: '#F59E0B' },
  ],
}

// Şehre özgü "Kısa İpuçları" — 4 küçük kart
const QUICK_TIPS = {
  istanbul: [
    { icon: '📅', title: 'En iyi zaman',         value: 'Nisan – Haziran',     accent: '#A855F7' },
    { icon: '🚇', title: 'Ulaşım',               value: 'Metro, Tramvay, Vapur', accent: '#3B82F6' },
    { icon: '💰', title: 'Ortalama Bütçe',       value: 'Orta',                accent: '#10B981' },
    { icon: '📆', title: 'Etkinlik Yoğunluğu',   value: 'Hafta sonu yoğun olur', accent: '#EC4899' },
  ],
  konya: [
    { icon: '📅', title: 'En iyi zaman',         value: 'Eylül – Aralık',     accent: '#A855F7' },
    { icon: '🚍', title: 'Ulaşım',               value: 'Tramvay ve Otobüs',   accent: '#3B82F6' },
    { icon: '💰', title: 'Ortalama Bütçe',       value: 'Uygun',              accent: '#10B981' },
    { icon: '📆', title: 'Etkinlik Yoğunluğu',   value: 'Şeb-i Arus döneminde', accent: '#EC4899' },
  ],
  default: [
    { icon: '📅', title: 'En iyi zaman',         value: 'İlkbahar / Sonbahar', accent: '#A855F7' },
    { icon: '🚇', title: 'Ulaşım',               value: 'Toplu taşıma uygun',  accent: '#3B82F6' },
    { icon: '💰', title: 'Ortalama Bütçe',       value: 'Orta',                accent: '#10B981' },
    { icon: '📆', title: 'Etkinlik Yoğunluğu',   value: 'Hafta sonu yoğun',    accent: '#EC4899' },
  ],
}

// Şehre özgü "klasik tur" — şimdilik elle hazırlanmış rotalar
const SUGGESTED_ROUTES = {
  konya: [
    {
      id: 'konya-classic',
      title: 'Konya Klasik Turu',
      duration: '1 Gün',
      stopCount: 5,
      distance: '4.8 km',
      thumbs: [
        'https://commons.wikimedia.org/wiki/Special:FilePath/Mevlana_M%C3%BCzesi_02.jpg?width=400',
        'https://commons.wikimedia.org/wiki/Special:FilePath/Alaeddin_Hill_Konya.jpg?width=400',
        'https://commons.wikimedia.org/wiki/Special:FilePath/Karatay_Medresesi.jpg?width=400',
        'https://commons.wikimedia.org/wiki/Special:FilePath/Sah%C4%B0p_Ata_K%C3%BClliyesi_-_Konya.jpg?width=400',
      ],
    },
  ],
  istanbul: [
    {
      id: 'istanbul-classic',
      title: 'Sultanahmet Turu',
      duration: '1 Gün',
      stopCount: 5,
      distance: '3.2 km',
      thumbs: [
        '/istanbul/sultanahmet.jpg',
        'https://i.pinimg.com/1200x/ce/f2/74/cef274e1bc183256c3ba5eb2d1563982.jpg',
        'https://i.pinimg.com/1200x/64/5d/9a/645d9aa075ca4fe938256fc7c46bebd9.jpg',
        'https://i.pinimg.com/736x/d3/67/42/d36742860ce51cbefc53eef87cd6bb68.jpg',
      ],
    },
  ],
}

export default function CityDetailPage({ city, onBack, onCreateRoute, onNavigate, onQuickRoute }) {
  const [placeCount, setPlaceCount] = useState(city?.placeCount || null)
  const [places, setPlaces] = useState([])
  const [placeCategory, setPlaceCategory] = useState('all')
  const [selectedPlace, setSelectedPlace] = useState(null)
  const [favTick, setFavTick] = useState(0)
  const [eventCount, setEventCount] = useState(0)
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [liked, setLiked] = useState(() => {
    const favs = readJSON(KEYS.FAV_CITIES, [])
    return city ? favs.includes(city.id) : false
  })
  const [favEventIds, setFavEventIds] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem('tswipe.favEvents') || '[]')) }
    catch { return new Set() }
  })

  const suggestedRoutes = SUGGESTED_ROUTES[city?.id] || []
  const whyVisit = WHY_VISIT[city?.id] || WHY_VISIT.default
  const quickTips = QUICK_TIPS[city?.id] || QUICK_TIPS.default

  useEffect(() => {
    if (!city) return
    setLoading(true)
    setPlaceCategory('all')
    const favs = readJSON(KEYS.FAV_CITIES, [])
    setLiked(favs.includes(city.id))
    Promise.all([
      fetch(`/api/places/${city.id}`).then(r => r.ok ? r.json() : { places: [], total: 0 }),
      fetch(`/api/events/${city.id}`).then(r => r.ok ? r.json() : { events: [], total: 0 }),
    ])
      .then(([placesData, evData]) => {
        const plist = Array.isArray(placesData?.places) ? placesData.places : []
        setPlaces(plist)
        setPlaceCount(plist.length)
        setEvents(Array.isArray(evData?.events) ? evData.events : [])
        setEventCount(evData?.total || 0)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [city?.id])

  const placeCategories = useMemo(() => {
    const cats = [...new Set(places.map((p) => p.category).filter(Boolean))]
    return cats
  }, [places])

  const filteredPlaces = useMemo(() => {
    if (placeCategory === 'all') return places
    return places.filter((p) => p.category === placeCategory)
  }, [places, placeCategory])

  const toggleCityFav = () => {
    if (!city) return
    const favs = new Set(readJSON(KEYS.FAV_CITIES, []))
    if (favs.has(city.id)) favs.delete(city.id)
    else favs.add(city.id)
    writeJSON(KEYS.FAV_CITIES, [...favs])
    scheduleUserSync()
    setLiked(favs.has(city.id))
  }

  const toggleEventFav = (id) => {
    setFavEventIds(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      try { localStorage.setItem('tswipe.favEvents', JSON.stringify([...next])) } catch {}
      return next
    })
  }

  const handleShare = async () => {
    const url = window.location.href
    const text = `${city?.name} — ${placeCount}+ gezilecek yer, ${eventCount} etkinlik`
    if (navigator.share) {
      try { await navigator.share({ title: text, url }) } catch {}
    } else {
      try { await navigator.clipboard.writeText(`${text} ${url}`) } catch {}
    }
  }

  if (!city) {
    return (
      <div className="h-full flex items-center justify-center bg-[#0b1020] text-white/60">
        Şehir bulunamadı
      </div>
    )
  }

  return (
    <div className="h-full flex bg-[#0a0617] text-white overflow-hidden relative">

      {/* AMBIENT ORB'LAR — sinematik atmosfer */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[20%] left-[8%] w-[300px] h-[300px] mix-blend-screen animate-orb-a" style={{
          background: 'radial-gradient(closest-side, rgba(168,85,247,0.30) 0%, transparent 70%)',
          filter: 'blur(50px)',
        }} />
        <div className="absolute bottom-[15%] right-[5%] w-[340px] h-[340px] mix-blend-screen animate-orb-b" style={{
          background: 'radial-gradient(closest-side, rgba(236,72,153,0.28) 0%, transparent 70%)',
          filter: 'blur(55px)',
        }} />
        <div className="absolute top-[55%] left-[40%] w-[260px] h-[260px] mix-blend-screen animate-orb-a" style={{
          background: 'radial-gradient(closest-side, rgba(59,130,246,0.22) 0%, transparent 70%)',
          filter: 'blur(50px)',
          animationDelay: '-7s',
        }} />
      </div>

      {/* SOL SIDEBAR (lg+) */}
      <Sidebar active="discover" onNavigate={onNavigate} eventCount={eventCount} />

      {/* ANA İÇERİK */}
      <div className="flex-1 min-w-0 flex flex-col">

      {/* SCROLL ALANI */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-2 relative z-10">

        {/* HERO — sinematik 380px (spec) */}
        <div className="relative h-[380px] overflow-hidden group rounded-b-[24px]">
          <img
            src={city.image}
            alt={city.name}
            className="w-full h-full object-cover scale-[1.04] group-hover:scale-[1.08] transition-transform duration-[2400ms] ease-out"
            onError={(e) => { e.target.style.display = 'none' }}
          />
          {/* Çift karartma — okunabilirlik + sayfaya blend */}
          <div className="absolute inset-0" style={{
            background:
              'linear-gradient(180deg, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0.10) 30%, rgba(11,6,23,0.50) 65%, rgba(11,6,23,0.96) 100%)',
          }} />
          {/* Spec radial glow — sağ üst mor (70% 30%) */}
          <div className="absolute inset-0 pointer-events-none" style={{
            background: 'radial-gradient(circle at 70% 30%, rgba(123,47,247,0.30) 0%, transparent 60%)',
          }} />
          {/* Pembe glow sağ alt */}
          <div className="absolute inset-y-0 right-0 w-1/2 mix-blend-overlay opacity-50 pointer-events-none" style={{
            background: 'radial-gradient(60% 80% at 100% 50%, rgba(241,7,163,0.40) 0%, transparent 70%)',
          }} />
          {/* Lens flare — sağ üst */}
          <div className="absolute top-4 right-8 w-32 h-32 pointer-events-none mix-blend-screen" style={{
            background: 'radial-gradient(closest-side, rgba(255,235,200,0.45) 0%, rgba(255,180,100,0.18) 35%, transparent 70%)',
            filter: 'blur(2px)',
          }} />
          {/* Üst beyaz reflection */}
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />
          {/* Noise */}
          <div className="absolute inset-0 opacity-[0.05] mix-blend-overlay pointer-events-none" style={{
            backgroundImage: "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")",
          }} />

          {/* Üst bar */}
          <div className="absolute top-0 left-0 right-0 px-4 pt-4 flex items-center justify-between z-10">
            <button
              onClick={onBack}
              className="flex items-center gap-1 h-10 pl-2 pr-3.5 rounded-xl bg-black/40 backdrop-blur-md border border-white/15 text-white active:scale-95 transition"
              aria-label="Geri"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 18l-6-6 6-6" />
              </svg>
              <span className="text-[14px] font-semibold">{city.name}</span>
              <svg className="w-3.5 h-3.5 opacity-70 ml-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setLiked(v => !v)}
                className={`w-10 h-10 rounded-xl backdrop-blur-md border flex items-center justify-center active:scale-95 transition ${
                  liked ? 'bg-pink-500/30 border-pink-400/60 text-pink-300' : 'bg-black/40 border-white/15 text-white'
                }`}
                aria-label="Favori"
              >
                {liked ? (
                  <svg className="w-[18px] h-[18px]" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                ) : (
                  <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
                  </svg>
                )}
              </button>
              <button
                onClick={handleShare}
                className="w-10 h-10 rounded-xl bg-black/40 backdrop-blur-md border border-white/15 text-white flex items-center justify-center active:scale-95 transition"
                aria-label="Paylaş"
              >
                <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0l-4 4m4-4l4 4M4 14v4a2 2 0 002 2h12a2 2 0 002-2v-4" />
                </svg>
              </button>
            </div>
          </div>

          {/* Şehir başlık (alt-sol) — büyük + paralaks */}
          <div className="absolute bottom-5 left-5 right-5 z-10 animate-parallax-float flex items-end justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="inline-flex items-center gap-1.5 text-[10.5px] text-purple-200 font-bold tracking-[0.18em] mb-2"
                 style={{ textShadow: '0 2px 8px rgba(0,0,0,0.6)' }}>
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                TÜRKİYE
              </p>
              <h1 className="font-bold leading-none tracking-tight"
                  style={{
                    fontSize: 'clamp(40px, 9vw, 64px)',
                    textShadow: '0 6px 32px rgba(0,0,0,0.85), 0 2px 8px rgba(0,0,0,0.6)',
                  }}>
                {city.name}
              </h1>
              {city.description && (
                <p className="text-white/85 text-[13.5px] mt-2 max-w-[420px] font-medium"
                   style={{ textShadow: '0 2px 12px rgba(0,0,0,0.7)' }}>
                  {city.description}
                </p>
              )}
            </div>

            {/* Şehir metadata rozetleri (plaka / bölge) */}
            <div className="hidden sm:flex flex-col items-end gap-1.5 flex-shrink-0">
              <div className="flex items-center gap-1.5">
                {city.plateCode && (
                  <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-[11px] font-bold text-white">
                    Plaka {city.plateCode}
                  </span>
                )}
                {city.region && (
                  <span className="px-2.5 py-1 rounded-lg bg-purple-500/20 border border-purple-400/35 text-[11px] font-semibold text-purple-200">
                    {city.region}
                  </span>
                )}
              </div>
              <button
                onClick={toggleCityFav}
                className={`text-[11px] font-semibold px-3 py-1 rounded-full border transition ${
                  liked
                    ? 'bg-pink-500/25 border-pink-400/50 text-pink-200'
                    : 'bg-black/40 border-white/15 text-white/80 hover:text-white'
                }`}
              >
                {liked ? '♥ Favori Şehir' : '♡ Favorilere Ekle'}
              </button>
            </div>
          </div>
        </div>

        {/* 3 STAT KARTI — premium glass + renkli glow */}
        <div className="px-4 -mt-4 grid grid-cols-3 gap-2.5 relative z-20">
          <StatCard
            icon="📍"
            accent="purple"
            value={`${placeCount ?? '...'}${placeCount > 50 ? '+' : ''}`}
            label="Gezilecek Yer"
            sub="Tarihi ve doğal güzellikler"
          />
          <StatCard
            icon="🎵"
            accent="pink"
            value={eventCount}
            label="Etkinlik"
            sub="Konser, festival ve daha fazlası"
          />
          <StatCard
            icon="🗺️"
            accent="blue"
            value={suggestedRoutes.length || '—'}
            label="Popüler Rota"
            sub="Senin için hazırlandı"
          />
        </div>

        {/* GEZİLECEK YERLER — gerçek katalog verisi + kategori filtresi */}
        <RevealSection>
          <div className="mt-7 px-4">
            <div className="flex items-end justify-between mb-3 px-1">
              <h3 className="text-[17px] font-bold flex items-center gap-2 tracking-tight leading-none">
                <span>🏛️</span>
                Gezilecek Yerler ({places.length})
              </h3>
              {places.length > 0 && (
                <button
                  onClick={onCreateRoute}
                  className="text-[11px] text-purple-300 font-semibold hover:text-purple-100 transition-colors"
                >
                  Swipe ile Seç →
                </button>
              )}
            </div>

            {placeCategories.length > 1 && (
              <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-3">
                <button
                  onClick={() => setPlaceCategory('all')}
                  className={`flex-shrink-0 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition ${
                    placeCategory === 'all'
                      ? 'bg-purple-500/25 border-purple-400/50 text-white'
                      : 'bg-white/[0.04] border-white/10 text-white/65'
                  }`}
                >
                  Tümü ({places.length})
                </button>
                {placeCategories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setPlaceCategory(cat)}
                    className={`flex-shrink-0 px-3 py-1.5 rounded-full text-[11px] font-semibold border capitalize transition ${
                      placeCategory === cat
                        ? 'bg-purple-500/25 border-purple-400/50 text-white'
                        : 'bg-white/[0.04] border-white/10 text-white/65'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[0, 1, 2].map((i) => <div key={i} className="skeleton h-[185px] rounded-2xl" />)}
              </div>
            ) : filteredPlaces.length === 0 ? (
              <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/10 text-center">
                <p className="text-[13px] text-white/75 font-medium">
                  {city.name} için henüz doğrulanmış gezi noktası kataloğa eklenmemiş.
                </p>
                <p className="text-[11px] text-white/45 mt-1">
                  Yönetim panelinden bu şehir için yeni yerler ekleyebilirsin.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {filteredPlaces.map((p) => {
                  const isFav = favTick >= 0 && isPlaceFavorited(p.id)
                  return (
                    <div
                      key={p.id}
                      onClick={() => setSelectedPlace(p)}
                      className="group rounded-2xl overflow-hidden border border-white/10 bg-white/[0.04] hover:border-purple-400/45 transition cursor-pointer flex flex-col"
                    >
                      <div className="relative h-[120px] bg-white/[0.05] overflow-hidden">
                        {p.image ? (
                          <img
                            src={p.image}
                            alt={p.name}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            onError={(e) => { e.target.style.display = 'none' }}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-white/30 text-[11px]">
                            Görsel yok
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            toggleFavoritePlace({ ...p, cityName: city.name })
                            setFavTick((v) => v + 1)
                          }}
                          className={`absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-md border transition ${
                            isFav ? 'bg-pink-500/40 border-pink-300/60 text-white' : 'bg-black/45 border-white/20 text-white/80'
                          }`}
                          aria-label="Favori"
                        >
                          {isFav ? '♥' : '♡'}
                        </button>
                        {p.rating && (
                          <span className="absolute bottom-1.5 left-2 text-[10px] font-bold text-amber-300 bg-black/55 px-1.5 py-0.5 rounded-md">
                            ★ {p.rating}
                          </span>
                        )}
                      </div>
                      <div className="p-2.5 flex-1 flex flex-col">
                        <p className="text-[13px] font-bold text-white leading-tight line-clamp-1">{p.name}</p>
                        <p className="text-[10.5px] text-white/55 mt-0.5 line-clamp-2 flex-1">{p.description}</p>
                        <div className="flex items-center justify-between text-[10px] text-white/50 mt-2 pt-1.5 border-t border-white/[0.06]">
                          <span className="capitalize">{p.category}</span>
                          <span>{p.duration ? `${p.duration} dk` : ''}</span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </RevealSection>

        {/* BUGÜNKÜ ETKİNLİKLER */}
        {eventCount > 0 && (
          <RevealSection>
            <div className="mt-7">
              <div className="px-5 flex items-end justify-between mb-3">
                <h3 className="text-[17px] font-bold flex items-center gap-2 tracking-tight leading-none">
                  <span className="text-[18px] drop-shadow-[0_2px_10px_rgba(245,158,11,0.55)]">🔥</span>
                  Bugünkü Etkinlikler
                </h3>
                <button className="text-[11px] text-purple-300 font-semibold hover:text-purple-100 transition-colors flex items-center gap-1 leading-none">
                  Tümünü Gör
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 18l6-6-6-6" />
                  </svg>
                </button>
              </div>
              <EventsScrollWithProgress
                events={events.slice(0, 6)}
                favEventIds={favEventIds}
                onToggleFav={toggleEventFav}
              />
            </div>
          </RevealSection>
        )}

        {loading && eventCount === 0 && (
          <div className="px-4 mt-6 grid grid-cols-3 gap-2">
            <div className="skeleton h-[160px] rounded-2xl" />
            <div className="skeleton h-[160px] rounded-2xl" />
            <div className="skeleton h-[160px] rounded-2xl" />
          </div>
        )}

        {!loading && eventCount === 0 && (
          <div className="mx-4 mt-6 p-4 rounded-2xl bg-white/[0.04] border border-white/10 text-center">
            <p className="text-[13px] text-white/70">Bu şehirde henüz etkinlik kataloğumuzda yok.</p>
            <p className="text-[11px] text-white/40 mt-1">Yakında eklenecek 🎟️</p>
          </div>
        )}

        {/* ÖNERİLEN ROTALAR */}
        {suggestedRoutes.length > 0 && (
          <RevealSection>
            <div className="mt-7 px-4">
              <div className="flex items-end justify-between mb-3 px-1">
                <h3 className="text-[17px] font-bold flex items-center gap-2 tracking-tight leading-none">
                  <span className="text-[18px] drop-shadow-[0_2px_10px_rgba(168,85,247,0.55)]">⭐</span>
                  Önerilen Rotalar
                </h3>
                <button className="text-[11px] text-purple-300 font-semibold hover:text-purple-100 transition-colors flex items-center gap-1 leading-none">
                  Tümünü Gör
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 18l6-6-6-6" />
                  </svg>
                </button>
              </div>
              {suggestedRoutes.map(route => (
                <SuggestedRouteCard key={route.id} route={route} />
              ))}
            </div>
          </RevealSection>
        )}

        {/* NEDEN GİTMELİSİN? — 3 görselli sebep kartı */}
        <RevealSection>
          <div className="mt-10 px-4">
            <h3 className="text-[17px] font-bold flex items-center gap-2 tracking-tight leading-none mb-4 px-1">
              <span className="text-[18px] drop-shadow-[0_2px_10px_rgba(236,72,153,0.55)]">💜</span>
              Neden Gitmelisin?
            </h3>
            <div className="grid grid-cols-3 gap-3">
              {whyVisit.map((w, i) => (
                <WhyCard key={i} item={w} />
              ))}
            </div>
          </div>
        </RevealSection>

        {/* KISA İPUÇLARI — 4 küçük cam kart */}
        <RevealSection>
          <div className="mt-10 px-4">
            <h3 className="text-[17px] font-bold flex items-center gap-2 tracking-tight leading-none mb-4 px-1">
              <span className="text-[18px] drop-shadow-[0_2px_10px_rgba(168,85,247,0.55)]">💡</span>
              Kısa İpuçları
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {quickTips.map((t, i) => (
                <TipCard key={i} item={t} />
              ))}
            </div>
          </div>
        </RevealSection>

        <div className="h-6" />
      </div>

      {/* STICKY ROTA OLUŞTUR — premium pulse CTA */}
      <div className="flex-shrink-0 px-4 pt-3 pb-4 border-t border-white/[0.06] relative z-10"
           style={{ background: 'linear-gradient(180deg, rgba(10,6,23,0.0) 0%, rgba(10,6,23,0.92) 30%, #0a0617 100%)' }}>
        <div className="relative">
          {/* Dış halo glow */}
          <div className="absolute -inset-2 rounded-full pointer-events-none animate-soft-glow" style={{
            background: 'radial-gradient(60% 80% at 50% 50%, rgba(168,85,247,0.55) 0%, rgba(236,72,153,0.40) 50%, transparent 75%)',
            filter: 'blur(20px)',
          }} />
          <button
            onClick={onCreateRoute}
            className="group relative w-full h-[62px] rounded-full text-white font-semibold flex items-center justify-center gap-2.5 active:scale-[0.98] hover:scale-[1.05] transition-all duration-300 overflow-hidden"
            style={{
              background: 'linear-gradient(90deg, #f107a3 0%, #7b2ff7 50%, #00c6ff 100%)',
              boxShadow:
                '0 0 40px rgba(241,7,163,0.50), ' +
                '0 0 80px rgba(0,198,255,0.30), ' +
                '0 22px 56px -10px rgba(123,47,247,0.65), ' +
                '0 0 0 1px rgba(255,255,255,0.12), ' +
                'inset 0 1px 0 rgba(255,255,255,0.28), ' +
                'inset 0 -2px 0 rgba(0,0,0,0.25)',
            }}
          >
            {/* Üst beyaz parıltı şeridi */}
            <span className="absolute top-0 inset-x-6 h-1/2 rounded-t-full pointer-events-none opacity-50" style={{
              background: 'linear-gradient(180deg, rgba(255,255,255,0.22) 0%, transparent 100%)',
            }} />
            {/* Animasyonlu shine */}
            <span className="absolute inset-y-0 -left-1/3 w-1/3 pointer-events-none animate-shine" style={{
              background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.40) 50%, transparent 100%)',
              transform: 'skewX(-20deg)',
            }} />
            {/* Mini sparkles */}
            <span className="absolute top-3 left-[35%] w-1 h-1 rounded-full bg-white/80 pointer-events-none" style={{ boxShadow: '0 0 6px rgba(255,255,255,0.9)' }} />
            <span className="absolute bottom-3 left-[60%] w-0.5 h-0.5 rounded-full bg-white/70 pointer-events-none" style={{ boxShadow: '0 0 4px rgba(255,255,255,0.8)' }} />

            <span className="relative text-[17px] leading-none">🚀</span>
            <span className="relative text-[16.5px] font-semibold tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]">
              Rota Oluştur
            </span>
          </button>
        </div>
        <p className="text-center text-[10.5px] text-white/45 mt-2.5">
          Kendi rotanı oluştur ve keşfet
        </p>
      </div>
      {/* /Ana içerik */}
      </div>
      {/* YER DETAY MODALI */}
      {selectedPlace && (
        <PlaceDetailPage
          place={selectedPlace}
          cityName={city.name}
          onBack={() => setSelectedPlace(null)}
          onAddToRoute={(p) => {
            addToLikedPool([p], city.id)
            if (onQuickRoute) onQuickRoute(city, [p])
          }}
        />
      )}
    </div>
  )
}

/* ----------------- ALT BİLEŞENLER ----------------- */

const STAT_ACCENTS = {
  purple: { hex: '#A855F7', glow: 'rgba(168,85,247,0.45)', iconBg: 'linear-gradient(135deg, #A855F7 0%, #7C3AED 100%)' },
  pink:   { hex: '#EC4899', glow: 'rgba(236,72,153,0.45)', iconBg: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)' },
  blue:   { hex: '#3B82F6', glow: 'rgba(59,130,246,0.45)', iconBg: 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)' },
}

function StatCard({ icon, accent, value, label, sub }) {
  const a = STAT_ACCENTS[accent] || STAT_ACCENTS.purple
  return (
    <div
      className="stat-card group relative rounded-2xl p-3 flex flex-col gap-2 border transition-all duration-300 cursor-pointer"
      style={{
        background: 'rgba(20,12,38,0.60)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        borderColor: `${a.hex}40`,
        boxShadow: `0 12px 32px -10px rgba(0,0,0,0.6), 0 0 0 1px ${a.hex}20, 0 0 32px -10px ${a.glow}`,
        transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      }}
    >
      {/* Üstte parlak gradient ışık şeridi */}
      <div className="absolute inset-x-0 top-0 h-px rounded-t-2xl pointer-events-none" style={{
        background: `linear-gradient(90deg, transparent 0%, ${a.hex}aa 50%, transparent 100%)`,
      }} />

      <div className="flex items-center gap-2">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center text-[18px] flex-shrink-0"
          style={{
            background: a.iconBg,
            boxShadow: `0 8px 20px -4px ${a.glow}, inset 0 1px 0 rgba(255,255,255,0.20)`,
          }}
        >
          {icon}
        </div>
        <p className="font-bold text-[22px] leading-none tabular-nums text-white">{value}</p>
      </div>
      <div className="min-w-0">
        <p className="text-[11.5px] text-white font-semibold leading-tight">{label}</p>
        {sub && <p className="text-[9.5px] text-white/50 leading-snug mt-0.5 line-clamp-2">{sub}</p>}
      </div>
    </div>
  )
}

function RevealSection({ children }) {
  const [ref, inView] = useInView()
  return (
    <div ref={ref} className={`scroll-reveal ${inView ? 'is-visible' : ''}`}>
      {children}
    </div>
  )
}

function EventsScrollWithProgress({ events, favEventIds, onToggleFav }) {
  const scrollRef = useRef(null)
  const [progress, setProgress] = useState(0) // 0..1 — görünür pencerenin başlangıcı
  const [visibleRatio, setVisibleRatio] = useState(1) // 0..1 — görünür / toplam

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const update = () => {
      const max = el.scrollWidth - el.clientWidth
      if (max <= 0) {
        setProgress(0)
        setVisibleRatio(1)
        return
      }
      setProgress(el.scrollLeft / max)
      setVisibleRatio(el.clientWidth / el.scrollWidth)
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [events])

  const indicatorWidth = Math.max(visibleRatio * 100, 18) // min %18 görünürlük
  const indicatorOffset = progress * (100 - indicatorWidth)

  return (
    <div>
      {/* Yatay scroll */}
      <div ref={scrollRef} className="px-5 overflow-x-auto scrollbar-none">
        <div className="flex gap-3 pb-1" style={{ width: 'max-content' }}>
          {events.map(ev => (
            <EventScrollCard
              key={ev.id}
              event={ev}
              isFav={favEventIds.has(ev.id)}
              onToggleFav={() => onToggleFav(ev.id)}
            />
          ))}
        </div>
      </div>

      {/* Mor scroll indicator — referansa uygun */}
      <div className="px-5 mt-3 flex justify-center">
        <div
          className="relative w-[180px] h-[3px] rounded-full overflow-hidden"
          style={{ background: 'rgba(255,255,255,0.06)' }}
        >
          <div
            className="absolute top-0 bottom-0 rounded-full transition-all duration-150"
            style={{
              width: `${indicatorWidth}%`,
              left: `${indicatorOffset}%`,
              background: 'linear-gradient(90deg, #7c3aed 0%, #ec4899 100%)',
              boxShadow: '0 0 12px rgba(124,58,237,0.85), 0 0 4px rgba(236,72,153,0.7)',
            }}
          />
        </div>
      </div>
    </div>
  )
}

function WhyCard({ item }) {
  return (
    <div
      className="why-card relative rounded-[20px] overflow-hidden cursor-pointer transition-all duration-300"
      style={{
        background: 'rgba(255,255,255,0.04)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(255,255,255,0.10)',
        boxShadow: '0 12px 32px -10px rgba(0,0,0,0.55)',
      }}
    >
      {/* Görsel — full bleed 180px */}
      <img
        src={item.image}
        alt={item.title}
        className="w-full h-[180px] object-cover transition-transform duration-[1200ms]"
        onError={(e) => { e.target.style.display = 'none' }}
      />
      {/* Karartma — alttan üste */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.30) 50%, transparent 100%)',
      }} />
      {/* Spec gradient border (purple → pink → blue) — overlay */}
      <div className="absolute inset-0 pointer-events-none rounded-[20px]" style={{
        padding: '1px',
        background: `linear-gradient(135deg, ${item.accent}, #ec4899, #3b82f6)`,
        WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
        WebkitMaskComposite: 'xor',
        maskComposite: 'exclude',
        opacity: 0.55,
      }} />
      {/* İçerik */}
      <div className="absolute inset-0 p-4 flex flex-col justify-end">
        <div
          className="icon-box w-9 h-9 rounded-[10px] flex items-center justify-center text-[16px] mb-2 self-start"
          style={{
            background: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)',
            boxShadow: '0 6px 18px -4px rgba(124,58,237,0.55), inset 0 1px 0 rgba(255,255,255,0.20)',
          }}
        >
          {item.icon}
        </div>
        <h4 className="text-white font-bold text-[16px] leading-tight tracking-tight">{item.title}</h4>
        <p className="text-white/70 text-[12px] leading-snug mt-1 line-clamp-2">{item.desc}</p>
      </div>
    </div>
  )
}

function TipCard({ item }) {
  return (
    <div
      className="tip rounded-[14px] p-3.5 flex items-center gap-2.5 transition-all duration-300 cursor-pointer"
      style={{
        background: 'rgba(255,255,255,0.04)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        border: '1px solid rgba(255,255,255,0.10)',
      }}
    >
      <div
        className="tip-icon w-[34px] h-[34px] rounded-[10px] flex items-center justify-center text-[15px] flex-shrink-0"
        style={{
          background: `linear-gradient(135deg, ${item.accent} 0%, ${item.accent}99 100%)`,
          boxShadow: `0 6px 16px -4px ${item.accent}66, inset 0 1px 0 rgba(255,255,255,0.20)`,
        }}
      >
        {item.icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] text-white/55 font-bold tracking-[0.10em] uppercase leading-none">{item.title}</p>
        <p className="text-white text-[12.5px] font-semibold leading-tight mt-1 truncate">{item.value}</p>
      </div>
    </div>
  )
}

function EventScrollCard({ event, isFav, onToggleFav }) {
  const v = CATEGORY_VIBES[event.category] || CATEGORY_VIBES.concert
  return (
    <div
      className="event-card relative w-[180px] rounded-3xl overflow-hidden border flex-shrink-0 cursor-pointer transition-all duration-[400ms]"
      style={{
        background: 'rgba(20,12,38,0.55)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        borderColor: 'rgba(255,255,255,0.08)',
        boxShadow: '0 18px 36px -12px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.03), 0 0 24px -12px rgba(168,85,247,0.20)',
        transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      }}
    >
      <div className="relative w-full h-[140px] overflow-hidden">
        <img
          src={event.image}
          alt={event.name}
          className="w-full h-full object-cover transition-transform duration-[1200ms]"
          onError={(e) => { e.target.style.display = 'none' }}
        />
        {/* Alt karartma — okunabilirlik */}
        <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, transparent 25%, rgba(0,0,0,0.65) 75%, rgba(8,4,16,0.95) 100%)' }} />
        {/* Kategori reflection */}
        <div className="absolute inset-x-0 bottom-0 h-1/3 mix-blend-overlay opacity-50 pointer-events-none" style={{
          background: `linear-gradient(0deg, ${v.accent}55 0%, transparent 100%)`,
        }} />

        <button
          onClick={(e) => { e.stopPropagation(); onToggleFav() }}
          className={`absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-md transition-all ${
            isFav ? 'bg-pink-500/40 text-pink-100 border border-pink-300/60 scale-110' : 'bg-black/40 text-white/90 border border-white/25 hover:bg-black/55'
          }`}
          style={isFav ? { boxShadow: '0 0 14px rgba(236,72,153,0.55)' } : undefined}
        >
          {isFav ? (
            <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          ) : (
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M4.318 6.318a4.5 4.5 0 016.364 0L12 7.636l1.318-1.318a4.5 4.5 0 116.364 6.364L12 20.364l-7.682-7.682a4.5 4.5 0 010-6.364z" />
            </svg>
          )}
        </button>

        {/* Saat badge — büyük + güçlü kontrast */}
        <div className="absolute bottom-2 left-2.5 text-white text-[14px] font-bold tabular-nums tracking-tight"
             style={{ textShadow: '0 2px 14px rgba(0,0,0,0.95), 0 0 20px rgba(0,0,0,0.5)' }}>
          {formatTime(event.startsAt)}
        </div>
      </div>
      <div className="p-3">
        <h4 className="text-white text-[13.5px] font-bold leading-tight line-clamp-2 min-h-[34px] tracking-tight">{event.name}</h4>
        <span
          className="inline-flex items-center gap-1 mt-2 text-[10px] font-bold px-2 py-1 rounded-md"
          style={{ background: `${v.accent}1f`, color: v.accent, border: `1px solid ${v.accent}50` }}
        >
          <span className="text-[10px] leading-none">{v.emoji}</span>
          {v.label}
        </span>
      </div>
    </div>
  )
}

function SuggestedRouteCard({ route }) {
  const tags = [
    `${route.duration === '1 Gün' ? '2.5 Saat' : route.duration}`,
    `${route.stopCount} Durak`,
    'Yürüyüş',
    'Tarihi',
  ]

  return (
    <div
      className="route-card relative cursor-pointer transition-all duration-300"
      style={{
        width: '100%',
        padding: '18px',
        borderRadius: '18px',
        background: 'rgba(255,255,255,0.04)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        border: '1px solid rgba(255,255,255,0.08)',
        boxShadow: '0 18px 40px -14px rgba(0,0,0,0.55)',
        display: 'grid',
        gridTemplateColumns: '110px 1fr auto',
        gap: '20px',
        alignItems: 'center',
      }}
    >
        {/* Gradient border halkası — premium accent */}
        <div className="absolute inset-0 pointer-events-none" style={{
          borderRadius: '16px',
          padding: '1px',
          background: 'linear-gradient(135deg, #9333ea, #ec4899, #3b82f6)',
          WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
          opacity: 0.40,
        }} />

        {/* [ SOL ] görsel 100×100 + POPÜLER ROTA badge */}
        <div className="relative" style={{ width: '100px', height: '100px' }}>
          <img
            src={route.thumbs[0]}
            alt={route.title}
            className="route-img w-full h-full"
            style={{ borderRadius: '14px', objectFit: 'cover' }}
            onError={(e) => { e.target.style.display = 'none' }}
          />
          <span
            className="absolute top-1.5 left-1.5 text-white text-[8.5px] font-bold tracking-[0.10em] whitespace-nowrap"
            style={{
              padding: '3px 6px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #9333ea 0%, #ec4899 100%)',
              boxShadow: '0 4px 12px -2px rgba(147,51,234,0.55), inset 0 1px 0 rgba(255,255,255,0.20)',
              border: '1px solid rgba(255,255,255,0.20)',
            }}
          >
            POPÜLER
          </span>
        </div>

        {/* [ ORTA ] içerik */}
        <div className="route-content min-w-0" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <h4 className="text-white font-semibold text-[17px] leading-tight tracking-tight truncate">{route.title}</h4>
          <p className="text-[12.5px] text-white/65 mt-1 mb-2.5">Tarihi dokuyu keşfet</p>
          <div className="flex items-center gap-2 flex-wrap">
            {tags.map((t, i) => (
              <span key={i}
                    className="text-[11px] font-medium text-white/85 whitespace-nowrap"
                    style={{
                      padding: '4px 10px',
                      borderRadius: '10px',
                      background: 'rgba(255,255,255,0.08)',
                      border: '1px solid rgba(255,255,255,0.06)',
                    }}>
                {t}
              </span>
            ))}
          </div>
        </div>

        {/* [ SAĞ ] rating üstte + buton altta (spec) */}
        <div
          className="route-right"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: '10px',
          }}
        >
          <div className="flex items-center gap-1 text-[14px] text-white font-bold whitespace-nowrap">
            <svg className="w-4 h-4 text-amber-400" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" /></svg>
            4.9
            <span className="text-white/45 text-[10.5px] font-semibold ml-0.5">(1.2k)</span>
          </div>
          <button
            className="route-btn relative text-white font-semibold flex items-center gap-2 active:scale-95 hover:scale-[1.04] transition-all duration-300 whitespace-nowrap overflow-hidden"
            style={{
              width: 'auto',
              padding: '10px 20px',
              borderRadius: '999px',
              fontSize: '13px',
              background: 'linear-gradient(90deg, #f107a3 0%, #7b2ff7 50%, #00c6ff 100%)',
              boxShadow:
                '0 0 24px rgba(241,7,163,0.50), ' +
                '0 0 40px rgba(0,198,255,0.30), ' +
                '0 10px 28px -6px rgba(123,47,247,0.55), ' +
                '0 0 0 1px rgba(255,255,255,0.12), ' +
                'inset 0 1px 0 rgba(255,255,255,0.25)',
            }}
          >
            {/* Üst beyaz parıltı şeridi */}
            <span className="absolute top-0 inset-x-3 h-1/2 rounded-t-full pointer-events-none opacity-40" style={{
              background: 'linear-gradient(180deg, rgba(255,255,255,0.30) 0%, transparent 100%)',
            }} />
            {/* Animasyonlu shine */}
            <span className="absolute inset-y-0 -left-1/3 w-1/3 pointer-events-none animate-shine" style={{
              background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.40) 50%, transparent 100%)',
              transform: 'skewX(-20deg)',
            }} />
            <span className="relative">Rota Detayları</span>
            <svg className="relative w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M13 5l7 7-7 7" />
            </svg>
          </button>
        </div>
    </div>
  )
}
