import { useEffect, useMemo, useState } from 'react'
import Sidebar from '../components/Sidebar'
import PlaceDetailPage from './PlaceDetailPage'
import {
  readJSON,
  writeJSON,
  KEYS,
  scheduleUserSync,
  toggleFavoritePlace,
  isPlaceFavorited,
  addToLikedPool,
} from '../lib/storage'

const REGIONS = [
  'Tümü',
  'Marmara',
  'Ege',
  'Akdeniz',
  'İç Anadolu',
  'Karadeniz',
  'Doğu Anadolu',
  'Güneydoğu Anadolu',
]

const DISCOVER_CATEGORIES = [
  { key: 'landmark',   label: 'Tarihi Yerler', emoji: '🏛️', gradient: 'from-amber-500/25 to-orange-600/15',   border: 'border-amber-400/35' },
  { key: 'museum',     label: 'Müzeler',       emoji: '🖼️', gradient: 'from-purple-500/25 to-indigo-600/15',  border: 'border-purple-400/35' },
  { key: 'park',       label: 'Park & Doğa',   emoji: '🌳', gradient: 'from-emerald-500/25 to-teal-600/15',   border: 'border-emerald-400/35' },
  { key: 'nature',     label: 'Doğal Güzellik',emoji: '🌿', gradient: 'from-green-500/25 to-emerald-600/15',  border: 'border-green-400/35' },
  { key: 'experience', label: 'Aktiviteler',   emoji: '✨', gradient: 'from-pink-500/25 to-rose-600/15',      border: 'border-pink-400/35' },
  { key: 'culture',    label: 'Kültür & Sanat',emoji: '🎭', gradient: 'from-blue-500/25 to-cyan-600/15',      border: 'border-blue-400/35' },
  { key: 'gallery',    label: 'Galeriler',     emoji: '🎨', gradient: 'from-fuchsia-500/25 to-purple-600/15', border: 'border-fuchsia-400/35' },
  { key: 'shopping',   label: 'Çarşı & Alışveriş', emoji: '🛍️', gradient: 'from-sky-500/25 to-blue-600/15', border: 'border-sky-400/35' },
]

const POPULAR_ROUTE_PRESETS = [
  {
    id: 'istanbul-tarihi',
    cityId: 'istanbul',
    title: 'İstanbul Tarihi Yarımada',
    badge: '1 GÜN',
    accent: 'from-purple-500 to-indigo-500',
    categoryFilter: ['landmark', 'museum'],
    count: 5,
  },
  {
    id: 'ankara-kultur',
    cityId: 'ankara',
    title: 'Ankara Cumhuriyet & Kültür',
    badge: '1 GÜN',
    accent: 'from-pink-500 to-rose-500',
    categoryFilter: ['museum', 'landmark'],
    count: 5,
  },
  {
    id: 'izmir-sahil',
    cityId: 'izmir',
    title: 'İzmir Sahil & Keşif Turu',
    badge: 'HAFTA SONU',
    accent: 'from-emerald-500 to-teal-500',
    categoryFilter: ['landmark', 'park', 'experience'],
    count: 5,
  },
]

export default function DiscoverPage({
  onCitySelect,
  onNavigate,
  onOpenSearch,
  onQuickRoute,
  userInterests = [],
}) {
  const [cities, setCities] = useState([])
  const [allPlaces, setAllPlaces] = useState([])
  const [events, setEvents] = useState([])
  const [weekendEvents, setWeekendEvents] = useState([])
  const [eventsMeta, setEventsMeta] = useState(null)
  const [loading, setLoading] = useState(true)

  const [quickQuery, setQuickQuery] = useState('')
  const [selectedRegion, setSelectedRegion] = useState('Tümü')
  const [showAllProvinces, setShowAllProvinces] = useState(false)
  const [detailPlace, setDetailPlace] = useState(null)
  const [favTick, setFavTick] = useState(0)
  const [presetLoadingId, setPresetLoadingId] = useState(null)

  const profile = useMemo(() => readJSON(KEYS.PROFILE, {}), [])
  const recentPlaces = useMemo(() => readJSON(KEYS.RECENT_PLACES, []), [detailPlace])
  const [favCityIds, setFavCityIds] = useState(() => new Set(readJSON(KEYS.FAV_CITIES, [])))

  useEffect(() => {
    setLoading(true)
    Promise.all([
      fetch('/api/places/cities?includeTours=0').then((r) => (r.ok ? r.json() : [])),
      fetch('/api/places/all?limit=120').then((r) => (r.ok ? r.json() : { places: [] })),
      fetch('/api/events').then((r) => (r.ok ? r.json() : { events: [], meta: null })),
      fetch('/api/events?weekend=1').then((r) => (r.ok ? r.json() : { events: [] })),
    ])
      .then(([cityList, placesData, evData, wkData]) => {
        setCities(Array.isArray(cityList) ? cityList : [])
        setAllPlaces(Array.isArray(placesData?.places) ? placesData.places : [])
        setEvents(Array.isArray(evData?.events) ? evData.events : [])
        setEventsMeta(evData?.meta || null)
        setWeekendEvents(Array.isArray(wkData?.events) ? wkData.events : [])
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  const cityMap = useMemo(() => new Map(cities.map((c) => [c.id, c])), [cities])

  const provinces = useMemo(
    () => cities.filter((c) => !c.isTour && !c.isRegion),
    [cities]
  )

  const coveredProvinceCount = useMemo(
    () => provinces.filter((c) => (c.placeCount || 0) > 0).length,
    [provinces]
  )

  const popularCities = useMemo(() => {
    return [...cities]
      .filter((c) => !c.isTour && (c.placeCount || 0) > 0)
      .sort((a, b) => (b.placeCount || 0) - (a.placeCount || 0))
      .slice(0, 8)
  }, [cities])

  const regionCities = useMemo(() => {
    let list = provinces
    if (selectedRegion !== 'Tümü') {
      list = list.filter((c) => c.region === selectedRegion)
    }
    return [...list].sort((a, b) => {
      if ((b.placeCount || 0) !== (a.placeCount || 0)) return (b.placeCount || 0) - (a.placeCount || 0)
      return (a.plateCode || '99').localeCompare(b.plateCode || '99')
    })
  }, [provinces, selectedRegion])

  // Kullanıcıya özel öneriler (seçili şehir + ilgi alanları)
  const personalizedPlaces = useMemo(() => {
    const interests = [...new Set([...(userInterests || []), ...(profile.hobbies || [])])].map((i) =>
      String(i).toLowerCase()
    )
    const preferredCity = String(profile.city || '').toLowerCase()
    const scored = allPlaces.map((p) => {
      let score = p.rating || 4
      const cName = (cityMap.get(p.cityId)?.name || '').toLowerCase()
      if (preferredCity && (p.cityId === preferredCity || cName.includes(preferredCity))) score += 3
      if (interests.length > 0) {
        const hay = [p.category, ...(p.tags || [])].join(' ').toLowerCase()
        for (const intr of interests) {
          if (hay.includes(intr)) score += 1.5
        }
      }
      return { place: p, score }
    })
    return scored.sort((a, b) => b.score - a.score).slice(0, 8).map((x) => x.place)
  }, [allPlaces, userInterests, profile.hobbies, profile.city, cityMap])

  // Hafta sonu aktiviteleri (aktif hafta sonu etkinlikleri + doğa/deneyim mekanları)
  const weekendActivities = useMemo(() => {
    if (weekendEvents.length > 0) return { type: 'events', items: weekendEvents.slice(0, 6) }
    const outdoor = allPlaces
      .filter((p) => ['park', 'nature', 'experience'].includes(p.category))
      .slice(0, 6)
    return { type: 'places', items: outdoor }
  }, [weekendEvents, allPlaces])

  const toggleCityFav = (id) => {
    setFavCityIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      writeJSON(KEYS.FAV_CITIES, [...next])
      scheduleUserSync()
      return next
    })
  }

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    onOpenSearch?.({ query: quickQuery, category: 'all' })
  }

  const handleOpenPresetRoute = async (preset) => {
    setPresetLoadingId(preset.id)
    try {
      const res = await fetch(`/api/places/${preset.cityId}`)
      const data = res.ok ? await res.json() : { places: [] }
      const list = Array.isArray(data.places) ? data.places : []
      const matched = list
        .filter((p) => preset.categoryFilter.includes(p.category))
        .slice(0, preset.count)
      const picked = matched.length >= 2 ? matched : list.slice(0, preset.count)
      const cityObj = cityMap.get(preset.cityId) || data.city || { id: preset.cityId, name: preset.title }
      if (picked.length > 0) {
        onQuickRoute?.(cityObj, picked)
      } else {
        onCitySelect?.(cityObj)
      }
    } catch {
      const cityObj = cityMap.get(preset.cityId)
      if (cityObj) onCitySelect?.(cityObj)
    } finally {
      setPresetLoadingId(null)
    }
  }

  const userName = profile.name?.trim() || 'Gezgin'

  return (
    <div className="h-full flex bg-[#0a0617] text-white overflow-hidden relative">
      {/* Ambient arkaplan */}
      <div className="absolute inset-0 pointer-events-none">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(50% 40% at 15% 5%, rgba(124,58,237,0.20) 0%, transparent 65%),' +
              'radial-gradient(45% 38% at 95% 28%, rgba(236,72,153,0.16) 0%, transparent 65%),' +
              'radial-gradient(60% 45% at 50% 100%, rgba(59,130,246,0.14) 0%, transparent 70%)',
          }}
        />
      </div>

      {/* SOL SIDEBAR */}
      <Sidebar active="discover" onNavigate={onNavigate} eventCount={eventsMeta?.activeTotal || 0} />

      {/* ANA İÇERİK */}
      <div className="flex-1 min-w-0 flex flex-col relative z-10 overflow-hidden">
        {/* ÜST ARAMA ÇUBUĞU */}
        <header className="flex-shrink-0 px-4 lg:px-7 pt-4 pb-3 border-b border-white/[0.06] bg-[#0a0617]/80 backdrop-blur-xl flex items-center gap-3">
          <div className="lg:hidden flex items-center gap-1.5 flex-shrink-0">
            <span className="text-[16px] font-bold tracking-tight">
              <span className="text-white">Travel</span>
              <span className="text-purple-400">Swipe</span>
            </span>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex-1 flex items-center gap-2">
            <div className="flex-1 flex items-center gap-2.5 px-4 py-2.5 rounded-full border border-white/10 bg-white/[0.05] focus-within:border-purple-400/55 transition">
              <svg className="w-4 h-4 text-white/50 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="81 ilde şehir, ilçe, mekan veya etkinlik ara..."
                className="flex-1 bg-transparent text-[13px] text-white placeholder-white/40 outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 text-white text-[12px] font-semibold hover:opacity-95 active:scale-95 transition flex-shrink-0"
            >
              Ara
            </button>
          </form>

          <button
            onClick={() => onNavigate?.('admin')}
            className="hidden sm:flex px-3 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-[11.5px] text-white/75 hover:text-white hover:bg-white/[0.09] transition flex-shrink-0"
            title="Yönetim Paneli"
          >
            🛡️ Yönetim
          </button>
        </header>

        {/* KAYDIRILABİLİR ANA SAYFA BÖLÜMLERİ */}
        <main className="flex-1 overflow-y-auto px-4 lg:px-7 py-5 space-y-8">
          {/* 1. KİŞİSELLEŞTİRİLMİŞ KEŞİF HERO */}
          <section
            className="relative rounded-3xl p-5 sm:p-6 border border-white/10 overflow-hidden"
            style={{
              background:
                'linear-gradient(135deg, rgba(124,58,237,0.26) 0%, rgba(236,72,153,0.16) 55%, rgba(15,23,42,0.85) 100%)',
              boxShadow: '0 24px 60px -24px rgba(124,58,237,0.45)',
            }}
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-xl">
                <p className="text-[11px] font-bold tracking-[0.16em] uppercase text-purple-300">
                  Türkiye Gezi & Şehir Keşif Platformu
                </p>
                <h1 className="text-[24px] sm:text-[28px] font-extrabold tracking-tight leading-tight">
                  Merhaba {userName}, bugün nereyi keşfedelim?
                </h1>
                <p className="text-[13px] text-white/70 leading-relaxed">
                  {profile.city
                    ? `${profile.city} ve Türkiye'nin 81 ilinde mekan keşfet, swipe ile listeni oluştur ve Google Maps rotanı başlat.`
                    : `81 il, ${allPlaces.length}+ katalog mekanı ve akıllı Google Maps rota planlayıcısı tek platformda.`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => onNavigate?.('fab')}
                  className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-purple-500 via-pink-500 to-blue-500 text-white text-[13px] font-bold shadow-lg shadow-purple-500/35 hover:scale-[1.02] active:scale-95 transition"
                >
                  🚀 Yeni Rota Oluştur
                </button>
                <button
                  onClick={() => onNavigate?.('events')}
                  className="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-white text-[13px] font-semibold hover:bg-white/15 transition"
                >
                  🎟️ Etkinlikler
                </button>
              </div>
            </div>
          </section>

          {/* 2. POPÜLER ŞEHİRLER */}
          <section>
            <SectionHeader
              title="Popüler Şehirler"
              subtitle="En zengin gezi rehberine sahip destinasyonlar"
              actionLabel="Tüm 81 İl"
              onAction={() => onNavigate?.('fab')}
            />
            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-[180px] rounded-2xl" />)}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {popularCities.map((city) => {
                  const isFav = favCityIds.has(city.id)
                  return (
                    <div
                      key={city.id}
                      onClick={() => onCitySelect?.(city)}
                      className="city-card group relative h-[185px] rounded-2xl overflow-hidden border border-white/10 bg-white/[0.04] cursor-pointer transition-all duration-300"
                    >
                      {city.image && (
                        <img
                          src={city.image}
                          alt={city.name}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                          onError={(e) => { e.target.style.display = 'none' }}
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleCityFav(city.id) }}
                        className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md border transition ${
                          isFav ? 'bg-pink-500/45 border-pink-300 text-white' : 'bg-black/45 border-white/20 text-white/80'
                        }`}
                        aria-label="Şehri favorile"
                      >
                        {isFav ? '♥' : '♡'}
                      </button>
                      <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/55 backdrop-blur-md text-[10px] font-bold text-purple-200 border border-white/10">
                        {city.placeCount} yer
                      </div>
                      <div className="absolute bottom-3 left-3 right-3">
                        <p className="text-[10px] text-white/65 font-medium">{city.region}</p>
                        <h3 className="text-[16px] font-bold text-white leading-tight">{city.name}</h3>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {/* 3. TÜRKİYE 81 İL & BÖLGE KEŞİF ALANI */}
          <section className="rounded-3xl p-4 sm:p-5 border border-white/10 bg-white/[0.03] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2 className="text-[17px] font-bold tracking-tight flex items-center gap-2">
                  <span>🗺️</span> Türkiye 81 İl Keşif Haritası
                </h2>
                <p className="text-[12px] text-white/55 mt-0.5">
                  81 ilin tamamı sistemde · {coveredProvinceCount} ilde doğrulanmaya hazır mekan kataloğu mevcut
                </p>
              </div>
              <button
                onClick={() => setShowAllProvinces((v) => !v)}
                className="text-[12px] font-semibold text-purple-300 hover:text-purple-100 self-start sm:self-auto"
              >
                {showAllProvinces ? 'Daha Az Göster' : `Tümünü Göster (${regionCities.length})`}
              </button>
            </div>

            {/* Bölge Sekmeleri */}
            <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-1">
              {REGIONS.map((reg) => (
                <button
                  key={reg}
                  onClick={() => setSelectedRegion(reg)}
                  className={`flex-shrink-0 px-3 py-1.5 rounded-full text-[11.5px] font-semibold border transition ${
                    selectedRegion === reg
                      ? 'bg-purple-500/25 border-purple-400/60 text-white'
                      : 'bg-white/[0.04] border-white/10 text-white/65 hover:text-white'
                  }`}
                >
                  {reg}
                </button>
              ))}
            </div>

            {/* İl Kartları */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
              {(showAllProvinces ? regionCities : regionCities.slice(0, 12)).map((c) => (
                <button
                  key={c.id}
                  onClick={() => onCitySelect?.(c)}
                  className="text-left px-3 py-2.5 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] hover:border-purple-400/45 transition flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold text-white truncate">{c.name}</p>
                    <p className="text-[10px] text-white/45">
                      {c.plateCode ? `${c.plateCode} · ` : ''}
                      {c.placeCount > 0 ? `${c.placeCount} yer` : 'Yakında'}
                    </p>
                  </div>
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${c.placeCount > 0 ? 'bg-emerald-400' : 'bg-white/20'}`} />
                </button>
              ))}
            </div>
          </section>

          {/* 4. KATEGORİLERE GÖRE KEŞİF */}
          <section>
            <SectionHeader
              title="Kategorilere Göre Keşfet"
              subtitle="İlgi alanına göre Türkiye genelinde yer ara"
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {DISCOVER_CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  onClick={() => onOpenSearch?.({ query: '', category: cat.key })}
                  className={`p-3.5 rounded-2xl border ${cat.border} bg-gradient-to-br ${cat.gradient} hover:scale-[1.02] active:scale-95 transition text-left flex items-center gap-3`}
                >
                  <span className="text-[22px] leading-none">{cat.emoji}</span>
                  <span className="text-[13px] font-bold text-white">{cat.label}</span>
                </button>
              ))}
            </div>
          </section>

          {/* 5. POPÜLER GEZİ ROTALARI */}
          <section>
            <SectionHeader
              title="Popüler Gezi Rotaları"
              subtitle="Tek tıkla optimize edilmiş Google Maps rotası başlat"
              actionLabel="Rotalarım"
              onAction={() => onNavigate?.('routes')}
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {POPULAR_ROUTE_PRESETS.map((preset) => {
                const c = cityMap.get(preset.cityId)
                return (
                  <div
                    key={preset.id}
                    className="rounded-2xl overflow-hidden border border-white/10 bg-white/[0.04] flex flex-col"
                  >
                    <div className="relative h-32 bg-white/[0.06] overflow-hidden">
                      {c?.image && (
                        <img src={c.image} alt={preset.title} loading="lazy" className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none' }} />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                      <span className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-md text-[10px] font-bold text-white bg-gradient-to-r ${preset.accent}`}>
                        {preset.badge}
                      </span>
                    </div>
                    <div className="p-3.5 flex-1 flex flex-col">
                      <h3 className="text-[15px] font-bold text-white">{preset.title}</h3>
                      <p className="text-[11.5px] text-white/55 mt-1">
                        {preset.count} seçkin durak · OSRM + Google Maps uyumlu
                      </p>
                      <button
                        onClick={() => handleOpenPresetRoute(preset)}
                        disabled={presetLoadingId === preset.id}
                        className={`mt-3 w-full py-2 rounded-xl text-[12px] font-bold text-white bg-gradient-to-r ${preset.accent} active:scale-95 transition disabled:opacity-60`}
                      >
                        {presetLoadingId === preset.id ? 'Hazırlanıyor...' : 'Rotayı Oluştur →'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          {/* 6. YAKINIMDAKİ / GÜNCEL ETKİNLİKLER */}
          <section>
            <SectionHeader
              title="Güncel Şehir Etkinlikleri"
              subtitle={events.length > 0 ? `${events.length} yaklaşan etkinlik` : 'Konser, festival, atölye ve sergiler'}
              actionLabel="Tüm Etkinlikler"
              onAction={() => onNavigate?.('events')}
            />
            {events.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {events.slice(0, 6).map((ev) => (
                  <div
                    key={ev.id}
                    onClick={() => setDetailPlace({ ...ev, cityName: cityMap.get(ev.cityId)?.name || ev.cityId })}
                    className="rounded-2xl overflow-hidden border border-white/10 bg-white/[0.04] hover:border-pink-400/45 transition cursor-pointer flex gap-3 p-2.5"
                  >
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-white/[0.05] flex-shrink-0">
                      {ev.image && <img src={ev.image} alt={ev.name} loading="lazy" className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none' }} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] text-pink-300 font-semibold uppercase">
                        {cityMap.get(ev.cityId)?.name || ev.cityId} · {new Date(ev.startsAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}
                      </p>
                      <h4 className="text-[13.5px] font-bold text-white line-clamp-2 leading-snug mt-0.5">{ev.name}</h4>
                      <p className="text-[11px] text-white/55 truncate mt-1">{ev.venueName}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-2xl border border-amber-400/25 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-[13px] font-semibold text-white">Aktif tarihli etkinlik kaydı bulunmuyor</p>
                  <p className="text-[11.5px] text-white/65 mt-0.5">
                    Katalogdaki {eventsMeta?.expiredTotal || 0} etkinlik geçmiş tarihlidir ve aktif listeden otomatik ayrılmıştır.
                  </p>
                </div>
                <button
                  onClick={() => onNavigate?.('events')}
                  className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-[12px] font-semibold text-white flex-shrink-0"
                >
                  Etkinlikler Sayfasına Git →
                </button>
              </div>
            )}
          </section>

          {/* 7. HAFTA SONU YAPILABİLECEK AKTİVİTELER */}
          {weekendActivities.items.length > 0 && (
            <section>
              <SectionHeader
                title="Hafta Sonu Yapılabilecekler"
                subtitle={weekendActivities.type === 'events' ? 'Bu hafta sonunun öne çıkan etkinlikleri' : 'Doğa, park ve açık hava deneyim önerileri'}
              />
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {weekendActivities.items.map((item) => (
                  <PlaceMiniCard
                    key={item.id}
                    item={item}
                    cityName={cityMap.get(item.cityId)?.name || item.cityId}
                    isFav={favTick >= 0 && isPlaceFavorited(item.id)}
                    onSelect={() => setDetailPlace({ ...item, cityName: cityMap.get(item.cityId)?.name || item.cityId })}
                    onToggleFav={() => {
                      toggleFavoritePlace({ ...item, cityName: cityMap.get(item.cityId)?.name || item.cityId })
                      setFavTick((v) => v + 1)
                    }}
                  />
                ))}
              </div>
            </section>
          )}

          {/* 8. KULLANICIYA ÖZEL ÖNERİLER */}
          {personalizedPlaces.length > 0 && (
            <section>
              <SectionHeader
                title="Sana Özel Öneriler"
                subtitle={
                  profile.city || (userInterests || []).length > 0
                    ? 'Profilindeki şehir ve ilgi alanlarına göre sıralandı'
                    : 'En yüksek puanlı gezi noktaları'
                }
                actionLabel="Tümünü Ara"
                onAction={() => onOpenSearch?.({ query: '', category: 'all' })}
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {personalizedPlaces.map((p) => (
                  <PlaceMiniCard
                    key={p.id}
                    item={p}
                    cityName={cityMap.get(p.cityId)?.name || p.cityId}
                    isFav={favTick >= 0 && isPlaceFavorited(p.id)}
                    onSelect={() => setDetailPlace({ ...p, cityName: cityMap.get(p.cityId)?.name || p.cityId })}
                    onToggleFav={() => {
                      toggleFavoritePlace({ ...p, cityName: cityMap.get(p.cityId)?.name || p.cityId })
                      setFavTick((v) => v + 1)
                    }}
                  />
                ))}
              </div>
            </section>
          )}

          {/* 9. SON KEŞFEDİLEN YERLER */}
          {recentPlaces.length > 0 && (
            <section>
              <SectionHeader
                title="Son Keşfedilen Yerler"
                subtitle="Yakın zamanda incelediğin mekanlar"
              />
              <div className="flex gap-3 overflow-x-auto scrollbar-none pb-2">
                {recentPlaces.slice(0, 10).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setDetailPlace(p)}
                    className="w-[180px] flex-shrink-0 text-left rounded-2xl overflow-hidden border border-white/10 bg-white/[0.04] hover:border-purple-400/45 transition"
                  >
                    <div className="h-24 bg-white/[0.06] overflow-hidden">
                      {p.image && <img src={p.image} alt={p.name} loading="lazy" className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none' }} />}
                    </div>
                    <div className="p-2.5">
                      <p className="text-[10px] text-purple-300 font-semibold truncate">{p.cityName || p.cityId}</p>
                      <p className="text-[12.5px] font-bold text-white truncate mt-0.5">{p.name}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>

      {detailPlace && (
        <PlaceDetailPage
          place={detailPlace}
          cityName={detailPlace.cityName || cityMap.get(detailPlace.cityId)?.name || ''}
          onBack={() => setDetailPlace(null)}
          onAddToRoute={(p) => {
            addToLikedPool([p], p.cityId)
            const c = cityMap.get(p.cityId) || { id: p.cityId, name: p.cityName || p.cityId }
            onQuickRoute?.(c, [p])
          }}
        />
      )}
    </div>
  )
}

function SectionHeader({ title, subtitle, actionLabel, onAction }) {
  return (
    <div className="flex items-end justify-between gap-2 mb-3">
      <div>
        <h2 className="text-[17px] font-bold tracking-tight text-white leading-tight">{title}</h2>
        {subtitle && <p className="text-[11.5px] text-white/55 mt-0.5">{subtitle}</p>}
      </div>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="text-[12px] font-semibold text-purple-300 hover:text-purple-100 transition flex-shrink-0"
        >
          {actionLabel} →
        </button>
      )}
    </div>
  )
}

function PlaceMiniCard({ item, cityName, isFav, onSelect, onToggleFav }) {
  return (
    <div
      onClick={onSelect}
      className="group rounded-2xl overflow-hidden border border-white/10 bg-white/[0.04] hover:border-purple-400/45 transition cursor-pointer flex flex-col"
    >
      <div className="relative h-28 bg-white/[0.06] overflow-hidden">
        {item.image ? (
          <img
            src={item.image}
            alt={item.name}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
            onError={(e) => { e.target.style.display = 'none' }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[10px] text-white/30">Görsel yok</div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
        <button
          onClick={(e) => { e.stopPropagation(); onToggleFav() }}
          className={`absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-md border transition ${
            isFav ? 'bg-pink-500/45 border-pink-300 text-white' : 'bg-black/45 border-white/20 text-white/80'
          }`}
          aria-label="Favori"
        >
          {isFav ? '♥' : '♡'}
        </button>
        {item.rating && (
          <span className="absolute bottom-1.5 left-2 text-[10px] font-bold text-amber-300 bg-black/55 px-1.5 py-0.5 rounded-md">
            ★ {item.rating}
          </span>
        )}
      </div>
      <div className="p-2.5 flex-1 flex flex-col">
        <p className="text-[10px] text-purple-300 font-semibold truncate">{cityName}</p>
        <h3 className="text-[13px] font-bold text-white line-clamp-1 mt-0.5">{item.name}</h3>
        <p className="text-[10.5px] text-white/55 line-clamp-2 mt-1 flex-1">{item.description}</p>
      </div>
    </div>
  )
}
