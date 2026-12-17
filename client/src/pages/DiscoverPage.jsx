import { useEffect, useMemo, useState } from 'react'
import Sidebar from '../components/Sidebar'
import PlaceDetailPage from './PlaceDetailPage'
import {
  getProfile,
  getFavCities,
  toggleFavCity,
  getSavedPlaces,
  toggleSavedPlace,
  getRecentPlaces,
  getSavedRoutes,
} from '../lib/storage'

const CATEGORIES = [
  { key: 'all',        label: 'Tümü',         emoji: '✨' },
  { key: 'landmark',   label: 'Tarihi',       emoji: '🏛️' },
  { key: 'museum',     label: 'Müzeler',      emoji: '🖼️' },
  { key: 'nature',     label: 'Doğa',         emoji: '⛰️' },
  { key: 'park',       label: 'Park & Sahil', emoji: '🌿' },
  { key: 'culture',    label: 'Kültür',       emoji: '🎭' },
  { key: 'food',       label: 'Lezzet',       emoji: '🍽️' },
  { key: 'experience', label: 'Deneyim',      emoji: '🧭' },
  { key: 'shopping',   label: 'Çarşı',        emoji: '🛍️' },
]

const WEEKEND_IDEAS = [
  { key: 'nature',     title: 'Doğa & Yürüyüş Kaçamağı',   desc: 'Şehir stresinden uzak doğal güzellikler', emoji: '🌲', gradient: 'linear-gradient(135deg, #059669 0%, #10B981 100%)' },
  { key: 'landmark',   title: 'Tarih & Kültür Rotası',     desc: 'Antik kentler, kaleler ve tarihi sokaklar', emoji: '🏛️', gradient: 'linear-gradient(135deg, #7C3AED 0%, #A855F7 100%)' },
  { key: 'experience', title: 'Hafta Sonu Aktiviteleri',   desc: 'Şehirde unutulmaz deneyimler ve manzara',  emoji: '🌅', gradient: 'linear-gradient(135deg, #DB2777 0%, #F59E0B 100%)' },
]

const POPULAR_ROUTES = [
  { cityId: 'istanbul',  title: 'İstanbul Tarihi Yarımada',    days: 1, tag: '1 Gün · Tarih & Kültür',  image: '/istanbul/sultanahmet.jpg' },
  { cityId: 'ankara',    title: 'Ankara Kültür & Müze Günü',   days: 1, tag: '1 Gün · Başkent Keşfi',   image: '/cities/ankara.jpg' },
  { cityId: 'izmir',     title: 'İzmir Kıyı & Antik Rota',     days: 2, tag: '2 Gün · Ege Esintisi',    image: '/istanbul/manzara.jpg' },
  { cityId: 'kapadokya', title: 'Kapadokya Vadiler & Balon',   days: 2, tag: '2 Gün · Doğa & Fotoğraf', image: '/istanbul/hero.jpg' },
]

export default function DiscoverPage({
  onCitySelect,
  onNavigate,
  onStartQuickRoute,
}) {
  const [profile] = useState(getProfile)
  const [cities, setCities] = useState([])
  const [featuredPlaces, setFeaturedPlaces] = useState([])
  const [events, setEvents] = useState([])
  const [archivedEventsCount, setArchivedEventsCount] = useState(0)
  const [loading, setLoading] = useState(true)

  // Unified Search & Filters
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [freeOnly, setFreeOnly] = useState(false)
  const [maxPrice, setMaxPrice] = useState(3)
  const [nearbyCoords, setNearbyCoords] = useState(null)
  const [locating, setLocating] = useState(false)
  const [searchResults, setSearchResults] = useState(null)
  const [searching, setSearching] = useState(false)

  // Local user state
  const [favCities, setFavCities] = useState(() => new Set(getFavCities()))
  const [savedPlaceIds, setSavedPlaceIds] = useState(() => new Set(getSavedPlaces().map(p => String(p.id))))
  const [recentPlaces, setRecentPlaces] = useState(getRecentPlaces)
  const [savedRoutes] = useState(getSavedRoutes)
  const [detailPlace, setDetailPlace] = useState(null)
  const [showAll81, setShowAll81] = useState(false)

  // Initial load
  useEffect(() => {
    setLoading(true)
    Promise.all([
      fetch('/api/places/cities').then(r => r.ok ? r.json() : []),
      fetch('/api/places/featured?limit=16').then(r => r.ok ? r.json() : { places: [] }),
      fetch('/api/events').then(r => r.ok ? r.json() : { events: [], archivedCount: 0 }),
    ])
      .then(([cityList, featData, evData]) => {
        setCities(Array.isArray(cityList) ? cityList : [])
        setFeaturedPlaces(Array.isArray(featData?.places) ? featData.places : [])
        setEvents(Array.isArray(evData?.events) ? evData.events : [])
        setArchivedEventsCount(evData?.archivedCount || 0)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  // Live unified search when query / filters / nearby active
  const isSearchActive = Boolean(query.trim() || category !== 'all' || freeOnly || maxPrice < 3 || nearbyCoords)

  useEffect(() => {
    if (!isSearchActive) {
      setSearchResults(null)
      return
    }
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      setSearching(true)
      const params = new URLSearchParams()
      if (query.trim()) params.set('q', query.trim())
      if (category !== 'all') params.set('category', category)
      if (freeOnly) params.set('free', '1')
      else if (maxPrice < 3) params.set('maxPrice', String(maxPrice))
      if (nearbyCoords) {
        params.set('lat', String(nearbyCoords.lat))
        params.set('lng', String(nearbyCoords.lng))
        params.set('radiusKm', '100')
      }
      fetch(`/api/search?${params.toString()}`, { signal: ctrl.signal })
        .then(r => r.ok ? r.json() : null)
        .then(data => { setSearchResults(data); setSearching(false) })
        .catch(() => setSearching(false))
    }, 200)

    return () => { clearTimeout(timer); ctrl.abort() }
  }, [query, category, freeOnly, maxPrice, nearbyCoords, isSearchActive])

  const nonTourCities = useMemo(() => cities.filter(c => !c.isTour), [cities])

  const popularCities = useMemo(() => {
    return [...nonTourCities]
      .filter(c => (c.placeCount || 0) > 0)
      .sort((a, b) => (b.placeCount || 0) - (a.placeCount || 0))
      .slice(0, 8)
  }, [nonTourCities])

  // Personalized recommendations based on profile hobbies
  const personalizedPlaces = useMemo(() => {
    const hobbies = new Set((profile.hobbies || []).map(h => h.toLocaleLowerCase('tr')))
    if (hobbies.size === 0) return featuredPlaces.slice(0, 8)
    return [...featuredPlaces]
      .sort((a, b) => {
        const sa = (a.tags || []).filter(t => hobbies.has(String(t).toLocaleLowerCase('tr'))).length
        const sb = (b.tags || []).filter(t => hobbies.has(String(t).toLocaleLowerCase('tr'))).length
        return sb - sa || (b.rating || 0) - (a.rating || 0)
      })
      .slice(0, 8)
  }, [featuredPlaces, profile.hobbies])

  const handleToggleNearby = () => {
    if (nearbyCoords) {
      setNearbyCoords(null)
      return
    }
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setNearbyCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setLocating(false)
      },
      () => setLocating(false),
      { timeout: 8000 }
    )
  }

  const handleToggleCityFav = (cityId) => {
    setFavCities(new Set(toggleFavCity(cityId)))
  }

  const handleTogglePlaceFav = (place) => {
    const next = toggleSavedPlace(place)
    setSavedPlaceIds(new Set(next.map(p => String(p.id))))
  }

  const openPlace = (place) => {
    setDetailPlace(place)
  }

  const closePlace = () => {
    setDetailPlace(null)
    setRecentPlaces(getRecentPlaces())
  }

  const cityById = useMemo(() => new Map(cities.map(c => [c.id, c])), [cities])

  const readyCitiesCount = useMemo(
    () => nonTourCities.filter(c => (c.placeCount || 0) > 0).length,
    [nonTourCities]
  )

  return (
    <div className="h-full flex bg-[#0a0617] text-white overflow-hidden">
      <Sidebar active="discover" onNavigate={onNavigate} eventCount={events.length || archivedEventsCount} />

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* ÜST ARAMA & FİLTRE ÇUBUĞU */}
        <div className="flex-shrink-0 px-4 lg:px-6 pt-4 pb-3 border-b border-white/[0.06] bg-[#0a0617]/95 backdrop-blur-md z-10 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="lg:hidden font-bold text-[16px] tracking-tight mr-1 flex-shrink-0">
              <span className="text-white">Travel</span><span className="text-purple-400">Swipe</span>
            </div>

            <div className="flex-1 relative">
              <svg className="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="81 il, ilçe, mekan veya etkinlik ara..."
                className="w-full pl-10 pr-8 py-2.5 rounded-full bg-white/[0.06] border border-white/10 text-[13px] text-white placeholder-white/40 outline-none focus:border-purple-400/60"
              />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50 hover:text-white text-xs"
                  aria-label="Temizle"
                >
                  ✕
                </button>
              )}
            </div>

            <button
              onClick={handleToggleNearby}
              disabled={locating}
              className={`px-3 py-2.5 rounded-full text-xs font-semibold border transition flex-shrink-0 ${
                nearbyCoords
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-white/[0.05] border-white/10 text-white/75 hover:text-white'
              }`}
            >
              {locating ? '📍...' : nearbyCoords ? '📍 Yakınım ✓' : '📍 Yakınım'}
            </button>

            <button
              onClick={() => setFreeOnly(v => !v)}
              className={`hidden sm:inline-flex px-3 py-2.5 rounded-full text-xs font-semibold border transition flex-shrink-0 ${
                freeOnly
                  ? 'bg-purple-500/25 border-purple-400/50 text-purple-200'
                  : 'bg-white/[0.05] border-white/10 text-white/75 hover:text-white'
              }`}
            >
              🆓 Ücretsiz
            </button>
          </div>

          {/* Kategori çubuğu */}
          <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
            {CATEGORIES.map(c => (
              <button
                key={c.key}
                onClick={() => setCategory(c.key)}
                className={`flex-shrink-0 px-3 py-1.5 rounded-full text-[11.5px] font-semibold border transition ${
                  category === c.key
                    ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white border-transparent'
                    : 'bg-white/[0.04] text-white/70 border-white/10 hover:text-white'
                }`}
              >
                {c.emoji} {c.label}
              </button>
            ))}
            <select
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              aria-label="Bütçe filtresi"
              className="flex-shrink-0 px-3 py-1.5 rounded-full text-[11.5px] font-semibold bg-[#131026] text-white/80 border border-white/10 outline-none"
            >
              <option value={3}>💰 Tüm Bütçeler</option>
              <option value={0}>🆓 Sadece Ücretsiz</option>
              <option value={1}>💵 Ekonomik</option>
              <option value={2}>💳 Orta Bütçe</option>
            </select>
          </div>
        </div>

        {/* ANA SCROLL ALANI */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 lg:px-6 py-5 space-y-8">
          {/* ARAMA SONUÇLARI GÖRÜNÜMÜ */}
          {isSearchActive ? (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">
                  {searching ? 'Aranıyor...' : 'Arama & Filtre Sonuçları'}
                </h2>
                <button
                  onClick={() => { setQuery(''); setCategory('all'); setFreeOnly(false); setMaxPrice(3); setNearbyCoords(null) }}
                  className="text-xs text-purple-300 font-semibold hover:underline"
                >
                  Filtreleri Temizle
                </button>
              </div>

              {searchResults && (
                <>
                  {searchResults.cities?.length > 0 && (
                    <section>
                      <h3 className="text-sm font-bold text-white/75 mb-2.5">
                        Şehirler ({searchResults.totals.cities})
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {searchResults.cities.slice(0, 8).map(c => (
                          <button
                            key={c.id}
                            onClick={() => onCitySelect?.(c)}
                            className="rounded-2xl p-3 bg-white/[0.04] border border-white/10 hover:border-purple-400/40 text-left transition flex items-center gap-3"
                          >
                            <div className="w-11 h-11 rounded-xl overflow-hidden bg-white/5 flex-shrink-0">
                              {c.image && <img src={c.image} alt={c.name} loading="lazy" className="w-full h-full object-cover" />}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-sm truncate">{c.name}</p>
                              <p className="text-[11px] text-white/50">{c.placeCount || 0} yer</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {searchResults.places?.length > 0 && (
                    <section>
                      <h3 className="text-sm font-bold text-white/75 mb-2.5">
                        Gezilecek Yerler ({searchResults.totals.places})
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {searchResults.places.map(p => (
                          <PlaceMiniCard
                            key={p.id}
                            place={p}
                            saved={savedPlaceIds.has(String(p.id))}
                            onOpen={() => openPlace(p)}
                            onToggleSave={() => handleTogglePlaceFav(p)}
                          />
                        ))}
                      </div>
                    </section>
                  )}

                  {searchResults.events?.length > 0 && (
                    <section>
                      <h3 className="text-sm font-bold text-white/75 mb-2.5">
                        Etkinlikler ({searchResults.totals.events})
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {searchResults.events.map(ev => (
                          <PlaceMiniCard
                            key={ev.id}
                            place={ev}
                            saved={false}
                            onOpen={() => openPlace(ev)}
                          />
                        ))}
                      </div>
                    </section>
                  )}

                  {searchResults.totals.cities === 0 && searchResults.totals.places === 0 && searchResults.totals.events === 0 && (
                    <div className="py-16 text-center text-white/55">
                      <p className="text-3xl mb-2">🔍</p>
                      <p className="font-semibold text-white">Eşleşen sonuç bulunamadı</p>
                      <p className="text-xs mt-1">Farklı bir şehir, ilçe veya kategori dene</p>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            <>
              {/* 1. KİŞİSELLEŞTİRİLMİŞ KARŞILAMA ALANI */}
              <section
                className="relative rounded-3xl p-5 sm:p-7 overflow-hidden border border-white/10"
                style={{
                  background: 'linear-gradient(135deg, rgba(124,58,237,0.28) 0%, rgba(236,72,153,0.16) 55%, rgba(15,23,42,0.9) 100%)',
                }}
              >
                <div className="max-w-xl">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-purple-300">
                    {profile.name ? `Merhaba ${profile.name} 👋` : 'Türkiye Gezi & Şehir Keşif Platformu'}
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-bold mt-1.5 leading-tight">
                    Bugün nerede gezmek istersin?
                  </h1>
                  <p className="text-white/70 text-xs sm:text-sm mt-2 leading-relaxed">
                    81 il rehberi, sağa kaydırarak kişisel gezi havuzu ve tek tıkla Google Maps rotası.
                  </p>
                  <div className="flex flex-wrap gap-2.5 mt-4">
                    <button
                      onClick={() => onNavigate?.('cities')}
                      className="px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-purple-500 to-pink-500 shadow-lg shadow-purple-500/35 active:scale-95 transition"
                    >
                      🗺️ 81 İli Keşfet
                    </button>
                    <button
                      onClick={() => onNavigate?.('events')}
                      className="px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold text-white bg-white/10 border border-white/15 hover:bg-white/15 active:scale-95 transition"
                    >
                      🎟️ Şehir Etkinlikleri
                    </button>
                    {savedRoutes.length > 0 && (
                      <button
                        onClick={() => onNavigate?.('routes')}
                        className="px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold text-purple-200 bg-purple-500/15 border border-purple-400/30 hover:bg-purple-500/25 transition"
                      >
                        📌 Rotalarım ({savedRoutes.length})
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {/* 2. POPÜLER ŞEHİRLER */}
              <section>
                <SectionHeader
                  title="Popüler Şehirler"
                  subtitle={`${readyCitiesCount} ilde mekan verisi hazır · Toplam ${nonTourCities.length} destinasyon`}
                  actionLabel="Tüm 81 İl →"
                  onAction={() => onNavigate?.('cities')}
                />
                {loading ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[1, 2, 3, 4].map(i => <div key={i} className="h-44 rounded-2xl bg-white/[0.04] animate-pulse" />)}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {popularCities.map(city => (
                      <div
                        key={city.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => onCitySelect?.(city)}
                        onKeyDown={(e) => { if (e.key === 'Enter') onCitySelect?.(city) }}
                        className="group relative h-44 rounded-2xl overflow-hidden cursor-pointer border border-white/10 bg-white/[0.04]"
                      >
                        {city.image && (
                          <img
                            src={city.image}
                            alt={city.name}
                            loading="lazy"
                            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            onError={(e) => { e.target.style.display = 'none' }}
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleToggleCityFav(city.id) }}
                          aria-label="Favori şehir"
                          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/50 backdrop-blur-md border border-white/15 flex items-center justify-center text-xs"
                        >
                          {favCities.has(city.id) ? '❤️' : '🤍'}
                        </button>
                        <div className="absolute bottom-0 inset-x-0 p-3">
                          <h3 className="font-bold text-[15px] leading-tight">{city.name}</h3>
                          <p className="text-[11px] text-white/70 mt-0.5">📍 {city.placeCount} gezilecek yer</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* 3. TÜRKİYE 81 İL HIZLI KEŞİF ŞERİDİ */}
              <section className="rounded-2xl p-4 bg-white/[0.03] border border-white/10">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h2 className="text-base font-bold">🇹🇷 Türkiye 81 İl Hızlı Keşif</h2>
                    <p className="text-[11px] text-white/50">Yeşil noktalı illerde gezilecek yer verisi aktif</p>
                  </div>
                  <button
                    onClick={() => setShowAll81(v => !v)}
                    className="text-xs text-purple-300 font-semibold hover:underline"
                  >
                    {showAll81 ? 'Daralt' : `Tümünü Göster (${nonTourCities.length})`}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(showAll81 ? nonTourCities : nonTourCities.slice(0, 24)).map(c => (
                    <button
                      key={c.id}
                      onClick={() => onCitySelect?.(c)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition flex items-center gap-1.5 ${
                        c.placeCount > 0
                          ? 'bg-purple-500/15 border-purple-400/30 text-white hover:bg-purple-500/25'
                          : 'bg-white/[0.03] border-white/10 text-white/55 hover:text-white'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${c.placeCount > 0 ? 'bg-emerald-400' : 'bg-white/25'}`} />
                      {c.name}
                    </button>
                  ))}
                </div>
              </section>

              {/* 4. GÜNCEL ETKİNLİKLER */}
              <section>
                <SectionHeader
                  title="Şehir İçi Etkinlikler"
                  subtitle={events.length > 0 ? `${events.length} yaklaşan etkinlik` : `${archivedEventsCount} arşiv kaydı mevcut · Güncel etkinlikleri takip et`}
                  actionLabel="Etkinlik Merkezi →"
                  onAction={() => onNavigate?.('events')}
                />
                {events.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {events.slice(0, 6).map(ev => (
                      <PlaceMiniCard key={ev.id} place={ev} onOpen={() => openPlace(ev)} />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl p-5 bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-white">Şu an aktif tarihli yaklaşan etkinlik bulunmuyor</p>
                      <p className="text-xs text-white/55 mt-1">
                        Geçmiş etkinlikler aktif listede gösterilmez. Arşivdeki {archivedEventsCount} etkinliği inceleyebilir veya Yönetim Panelinden güncel etkinlik ekleyebilirsin.
                      </p>
                    </div>
                    <button
                      onClick={() => onNavigate?.('events')}
                      className="px-4 py-2 rounded-xl bg-purple-500/20 border border-purple-400/35 text-purple-200 text-xs font-semibold flex-shrink-0"
                    >
                      Etkinliklere Git →
                    </button>
                  </div>
                )}
              </section>

              {/* 5. HAFTA SONU YAPILABİLECEK AKTİVİTELER */}
              <section>
                <SectionHeader title="Hafta Sonu Ne Yapabilirim?" subtitle="İlgi alanına göre hızlı kategori keşfi" />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {WEEKEND_IDEAS.map(idea => (
                    <button
                      key={idea.key}
                      onClick={() => setCategory(idea.key)}
                      className="rounded-2xl p-4 text-left border border-white/15 hover:scale-[1.01] active:scale-[0.99] transition"
                      style={{ background: idea.gradient }}
                    >
                      <span className="text-2xl">{idea.emoji}</span>
                      <h3 className="font-bold text-[15px] mt-2">{idea.title}</h3>
                      <p className="text-white/85 text-xs mt-1">{idea.desc}</p>
                    </button>
                  ))}
                </div>
              </section>

              {/* 6. POPÜLER GEZİ ROTALARI */}
              <section>
                <SectionHeader title="Popüler Gezi Rotaları" subtitle="Tek tıkla şehir seçip akıllı rotanı oluştur" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {POPULAR_ROUTES.map(pr => {
                    const targetCity = cityById.get(pr.cityId)
                    return (
                      <button
                        key={pr.cityId}
                        onClick={() => targetCity && (onStartQuickRoute ? onStartQuickRoute(targetCity, pr.days) : onCitySelect?.(targetCity))}
                        className="group relative h-36 rounded-2xl overflow-hidden text-left border border-white/10"
                      >
                        <img
                          src={targetCity?.image || pr.image}
                          alt={pr.title}
                          loading="lazy"
                          className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                        <div className="absolute bottom-0 inset-x-0 p-3">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/80 text-white">{pr.tag}</span>
                          <h3 className="font-bold text-sm mt-1.5 leading-snug">{pr.title}</h3>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </section>

              {/* 7. SANA ÖZEL ÖNERİLER */}
              <section>
                <SectionHeader
                  title="Sana Özel Öneriler"
                  subtitle={profile.hobbies?.length ? `İlgi alanlarına göre (${profile.hobbies.slice(0, 3).join(', ')})` : 'Türkiye genelinde en yüksek puanlı noktalar'}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {personalizedPlaces.map(p => (
                    <PlaceMiniCard
                      key={p.id}
                      place={p}
                      saved={savedPlaceIds.has(String(p.id))}
                      onOpen={() => openPlace(p)}
                      onToggleSave={() => handleTogglePlaceFav(p)}
                    />
                  ))}
                </div>
              </section>

              {/* 8. SON KEŞFEDİLEN YERLER */}
              {recentPlaces.length > 0 && (
                <section>
                  <SectionHeader title="Son Keşfedilen Yerler" subtitle="Son incelediğin mekanlar" />
                  <div className="flex gap-3 overflow-x-auto scrollbar-none pb-2">
                    {recentPlaces.map(p => (
                      <div key={p.id} className="w-60 flex-shrink-0">
                        <PlaceMiniCard
                          place={p}
                          saved={savedPlaceIds.has(String(p.id))}
                          onOpen={() => openPlace(p)}
                          onToggleSave={() => handleTogglePlaceFav(p)}
                        />
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>

      {detailPlace && (
        <PlaceDetailPage
          place={detailPlace}
          cityName={detailPlace.cityName}
          onBack={closePlace}
        />
      )}
    </div>
  )
}

function SectionHeader({ title, subtitle, actionLabel, onAction }) {
  return (
    <div className="flex items-end justify-between gap-2 mb-3">
      <div>
        <h2 className="text-[17px] font-bold tracking-tight text-white">{title}</h2>
        {subtitle && <p className="text-[11.5px] text-white/50 mt-0.5">{subtitle}</p>}
      </div>
      {actionLabel && onAction && (
        <button onClick={onAction} className="text-xs font-semibold text-purple-300 hover:text-purple-200 flex-shrink-0">
          {actionLabel}
        </button>
      )}
    </div>
  )
}

function PlaceMiniCard({ place, saved = false, onOpen, onToggleSave }) {
  const isEvent = place.type === 'event' || Boolean(place.startsAt)
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === 'Enter') onOpen?.() }}
      className="group rounded-2xl overflow-hidden bg-white/[0.04] border border-white/10 hover:border-purple-400/40 transition cursor-pointer flex flex-col"
    >
      <div className="relative h-32 bg-white/[0.05] overflow-hidden">
        {place.image && (
          <img
            src={place.image}
            alt={place.name}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            onError={(e) => { e.target.style.display = 'none' }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
        {onToggleSave && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onToggleSave() }}
            aria-label="Favori"
            className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/55 backdrop-blur-md flex items-center justify-center text-xs"
          >
            {saved ? '❤️' : '🤍'}
          </button>
        )}
        <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[10.5px]">
          <span className="px-2 py-0.5 rounded-full bg-black/60 text-white/90 font-semibold truncate">
            {isEvent ? '🎟️ Etkinlik' : (place.cityName || place.category)}
          </span>
          {place.distanceKm != null ? (
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/80 text-white font-bold">{place.distanceKm} km</span>
          ) : place.rating ? (
            <span className="px-1.5 py-0.5 rounded-full bg-black/60 text-amber-300 font-bold">★ {place.rating}</span>
          ) : null}
        </div>
      </div>
      <div className="p-3 flex-1 flex flex-col">
        <h3 className="font-bold text-[13.5px] text-white leading-snug truncate">{place.name}</h3>
        <p className="text-[11px] text-white/55 mt-1 line-clamp-2 flex-1">{place.description}</p>
        <div className="flex items-center justify-between text-[10.5px] text-white/45 mt-2 pt-2 border-t border-white/[0.06]">
          <span className="truncate">{place.district || place.venueName || place.cityName || ''}</span>
          {place.duration && <span>⏱️ {place.duration} dk</span>}
        </div>
      </div>
    </div>
  )
}
