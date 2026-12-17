import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import { apiFetch, getCategoryMeta } from '../lib/api'
import Sidebar from '../components/Sidebar'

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
  { id: 'landmark',   label: 'Tarihi Yerler',    emoji: '🏛️', gradient: 'from-purple-600/35 to-indigo-600/20' },
  { id: 'museum',     label: 'Müzeler',          emoji: '🏺', gradient: 'from-blue-600/35 to-cyan-600/20' },
  { id: 'nature',     label: 'Doğal Güzellik',   emoji: '🌿', gradient: 'from-emerald-600/35 to-teal-600/20' },
  { id: 'park',       label: 'Park & Yürüyüş',   emoji: '🌳', gradient: 'from-green-600/35 to-emerald-600/20' },
  { id: 'experience', label: 'Aktivite & Deneyim', emoji: '✨', gradient: 'from-amber-500/35 to-orange-600/20' },
  { id: 'culture',    label: 'Kültür & Sanat',   emoji: '🎭', gradient: 'from-pink-600/35 to-rose-600/20' },
  { id: 'gallery',    label: 'Galeriler',        emoji: '🎨', gradient: 'from-fuchsia-600/35 to-purple-600/20' },
  { id: 'shopping',   label: 'Çarşı & Lezzet',   emoji: '🛍️', gradient: 'from-yellow-500/30 to-amber-600/20' },
]

function formatEventShort(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export default function DiscoverPage({
  onCitySelect,
  onNavigate,
  onOpenSearch,
  onOpenPlace,
  onOpenFeaturedRoute,
  onStartSwipeForCity,
}) {
  const {
    user,
    cities,
    homeCityId,
    setHomeCityId,
    hobbies,
    favCities,
    favPlaces,
    favEvents,
    toggleCollection,
    history,
    eventMeta,
  } = useApp()

  const [quickQuery, setQuickQuery] = useState('')
  const [selectedRegion, setSelectedRegion] = useState('Tümü')
  const [cityPlaces, setCityPlaces] = useState([])
  const [cityEvents, setCityEvents] = useState([])
  const [featuredRoutes, setFeaturedRoutes] = useState([])
  const [loadingFeed, setLoadingFeed] = useState(true)

  const homeCity = useMemo(
    () => cities.find(c => c.id === homeCityId) || cities.find(c => c.id === 'istanbul') || null,
    [cities, homeCityId]
  )

  const provinces = useMemo(
    () => cities.filter(c => c.isProvince).sort((a, b) => Number(a.plateCode) - Number(b.plateCode)),
    [cities]
  )

  const citiesWithPlaces = useMemo(
    () => cities.filter(c => !c.isTour && (c.placeCount || 0) > 0).sort((a, b) => (b.placeCount || 0) - (a.placeCount || 0)),
    [cities]
  )

  const popularCities = useMemo(() => citiesWithPlaces.slice(0, 8), [citiesWithPlaces])

  const regionProvinces = useMemo(() => {
    const base = selectedRegion === 'Tümü' ? provinces : provinces.filter(p => p.region === selectedRegion)
    // Önce mekan verisi olan illeri üstte göster, sonra plaka sırası
    return [...base].sort((a, b) => (b.placeCount || 0) - (a.placeCount || 0) || Number(a.plateCode) - Number(b.plateCode)).slice(0, 12)
  }, [provinces, selectedRegion])

  useEffect(() => {
    let cancelled = false
    setLoadingFeed(true)
    const targetCity = homeCityId || 'istanbul'

    Promise.all([
      apiFetch(`/api/places/${targetCity}`).catch(() => ({ places: [] })),
      apiFetch(`/api/events/${targetCity}`).catch(() => ({ events: [] })),
      apiFetch('/api/places/featured/routes').catch(() => ({ routes: [] })),
    ]).then(([plData, evData, rtData]) => {
      if (cancelled) return
      setCityPlaces(Array.isArray(plData?.places) ? plData.places : [])
      setCityEvents(Array.isArray(evData?.events) ? evData.events : [])
      setFeaturedRoutes(Array.isArray(rtData?.routes) ? rtData.routes : [])
      setLoadingFeed(false)
    })

    return () => { cancelled = true }
  }, [homeCityId])

  // Hafta sonu yapılabilecek aktiviteler (doğa, park, deneyim, manzara)
  const weekendActivities = useMemo(() => {
    const preferred = new Set(['nature', 'park', 'experience', 'viewpoint', 'beach', 'culture'])
    const list = cityPlaces.filter(p => preferred.has(p.category))
    return (list.length > 0 ? list : cityPlaces).slice(0, 6)
  }, [cityPlaces])

  // Kullanıcıya özel öneriler (ilgi alanları & puan ağırlıklı)
  const personalizedPlaces = useMemo(() => {
    const hobbySet = new Set((hobbies || []).map(h => String(h).toLocaleLowerCase('tr')))
    const favSet = new Set(favPlaces.map(String))
    const scored = cityPlaces
      .filter((p, idx, arr) => arr.findIndex(x => x.name === p.name) === idx)
      .map(p => {
        const tagScore = (p.tags || []).filter(t => hobbySet.has(String(t).toLocaleLowerCase('tr'))).length * 2
        const favBoost = favSet.has(String(p.id)) ? 0.5 : 0
        return { p, score: tagScore + favBoost + (p.rating || 4) }
      })
      .sort((a, b) => b.score - a.score)
      .map(x => x.p)
    return scored.slice(0, 6)
  }, [cityPlaces, hobbies, favPlaces])

  const favCitySet = useMemo(() => new Set(favCities.map(String)), [favCities])
  const favPlaceSet = useMemo(() => new Set(favPlaces.map(String)), [favPlaces])
  const favEventSet = useMemo(() => new Set(favEvents.map(String)), [favEvents])

  const submitSearch = (e) => {
    e.preventDefault()
    onOpenSearch?.({ q: quickQuery.trim() })
  }

  return (
    <div className="h-full flex bg-[#090614] text-white overflow-hidden">
      <Sidebar active="discover" onNavigate={onNavigate} />

      <div className="flex-1 min-w-0 overflow-y-auto overscroll-contain">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24 lg:pb-12 space-y-10">

          {/* ═══ 1. KİŞİSELLEŞTİRİLMİŞ KEŞİF HERO + ARAMA ═══ */}
          <section
            className="relative rounded-3xl p-5 sm:p-7 overflow-hidden border border-white/10"
            style={{
              background:
                'radial-gradient(60% 90% at 90% 10%, rgba(236,72,153,0.24) 0%, transparent 65%), ' +
                'radial-gradient(60% 80% at 10% 0%, rgba(124,58,237,0.32) 0%, transparent 65%), ' +
                'linear-gradient(180deg, rgba(22,16,42,0.96) 0%, rgba(13,10,28,0.98) 100%)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-widest text-purple-300">
                  {user ? `Tekrar hoş geldin, ${user.name.split(' ')[0]}` : 'Türkiye Gezi & Şehir Keşif Platformu'}
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
                  Bugün {homeCity?.name || 'Türkiye'}’de ne keşfedelim?
                </h1>
              </div>

              {/* Hızlı şehir değiştirici */}
              <div className="flex items-center gap-2">
                <select
                  value={homeCityId}
                  onChange={(e) => setHomeCityId(e.target.value)}
                  aria-label="Aktif şehir seç"
                  className="bg-white/[0.08] border border-white/15 rounded-xl px-3 py-2 text-[13px] font-semibold text-white outline-none focus:border-purple-400"
                >
                  {citiesWithPlaces.map(c => (
                    <option key={c.id} value={c.id} className="bg-[#120d26] text-white">
                      {c.emoji} {c.name} ({c.placeCount} yer)
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => onNavigate?.('admin')}
                  className="lg:hidden px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-[12px] font-semibold text-white/80"
                  title="Yönetim Paneli"
                >
                  Admin
                </button>
              </div>
            </div>

            {/* Global Arama Çubuğu */}
            <form onSubmit={submitSearch} className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <svg className="w-4 h-4 text-white/45 absolute left-4 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                  <circle cx="11" cy="11" r="8" />
                  <path d="M21 21l-4.35-4.35" strokeLinecap="round" />
                </svg>
                <input
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder="Şehir, ilçe, müze, plaj veya etkinlik ara..."
                  className="w-full pl-11 pr-4 py-3 rounded-2xl bg-black/35 border border-white/12 text-[14px] text-white placeholder-white/40 outline-none focus:border-purple-400 transition"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="px-5 py-3 rounded-2xl font-bold text-[13.5px] text-white transition active:scale-95"
                  style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)' }}
                >
                  Ara
                </button>
                <button
                  type="button"
                  onClick={() => onOpenSearch?.({ nearby: true })}
                  className="px-4 py-3 rounded-2xl font-semibold text-[13px] bg-white/[0.08] border border-white/12 hover:bg-white/[0.12] transition whitespace-nowrap"
                >
                  📍 Yakınımdakiler
                </button>
              </div>
            </form>

            {/* Hızlı Aksiyonlar */}
            <div className="flex flex-wrap items-center gap-2 mt-4">
              {homeCity && (
                <button
                  onClick={() => onStartSwipeForCity?.(homeCity)}
                  className="px-3.5 py-2 rounded-xl text-[12.5px] font-bold bg-purple-500/25 border border-purple-400/40 text-purple-100 hover:bg-purple-500/35 transition"
                >
                  ✨ {homeCity.name}’da Swipe Başlat
                </button>
              )}
              <button
                onClick={() => onNavigate?.('cities')}
                className="px-3.5 py-2 rounded-xl text-[12.5px] font-semibold bg-white/[0.06] border border-white/10 text-white/85 hover:bg-white/[0.10] transition"
              >
                🗺️ 81 İl Rehberi ({citiesWithPlaces.length} il aktif)
              </button>
              <button
                onClick={() => onNavigate?.('events')}
                className="px-3.5 py-2 rounded-xl text-[12.5px] font-semibold bg-white/[0.06] border border-white/10 text-white/85 hover:bg-white/[0.10] transition"
              >
                🎟️ Etkinlikler ({eventMeta.active} aktif)
              </button>
              <button
                onClick={() => onNavigate?.('routes')}
                className="px-3.5 py-2 rounded-xl text-[12.5px] font-semibold bg-white/[0.06] border border-white/10 text-white/85 hover:bg-white/[0.10] transition"
              >
                🧭 Rotalarım
              </button>
            </div>
          </section>

          {/* ═══ 2. TÜRKİYE 81 İL KEŞİF ALANI ═══ */}
          <section className="space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-bold">Türkiye 81 İl Keşif Alanı</h2>
                <p className="text-[12.5px] text-white/55 mt-0.5">
                  7 coğrafi bölgeye göre illeri filtrele; mevcut veri kapsamını anlık gör.
                </p>
              </div>
              <button
                onClick={() => onNavigate?.('cities')}
                className="text-[12.5px] font-semibold text-purple-300 hover:text-purple-200 whitespace-nowrap"
              >
                81 İlin Tamamı →
              </button>
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {REGIONS.map(reg => (
                <button
                  key={reg}
                  onClick={() => setSelectedRegion(reg)}
                  className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap border transition ${
                    selectedRegion === reg
                      ? 'bg-purple-500/25 border-purple-400/50 text-purple-100'
                      : 'bg-white/[0.04] border-white/10 text-white/65 hover:text-white'
                  }`}
                >
                  {reg}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {regionProvinces.map(city => (
                <button
                  key={city.id}
                  onClick={() => onCitySelect?.(city)}
                  className="group text-left p-3 rounded-2xl bg-white/[0.04] border border-white/[0.08] hover:border-purple-400/40 hover:bg-white/[0.07] transition flex items-center gap-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-400/25 flex items-center justify-center text-[13px] font-extrabold text-purple-200 flex-shrink-0">
                    {city.plateCode || 'TR'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-bold text-white truncate">{city.name}</div>
                    <div className="text-[11px] text-white/50 truncate">
                      {city.placeCount > 0 ? `${city.placeCount} gezi noktası` : 'Veri ekleniyor'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* ═══ 3. POPÜLER ŞEHİRLER ═══ */}
          <section className="space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <h2 className="text-lg sm:text-xl font-bold">Popüler Şehirler</h2>
                <p className="text-[12.5px] text-white/55 mt-0.5">En zengin gezi noktasına sahip destinasyonlar</p>
              </div>
              <button onClick={() => onNavigate?.('cities')} className="text-[12.5px] font-semibold text-purple-300">
                Tümü →
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
              {popularCities.map(city => {
                const isFav = favCitySet.has(String(city.id))
                return (
                  <div
                    key={city.id}
                    onClick={() => onCitySelect?.(city)}
                    className="group relative h-48 rounded-2xl overflow-hidden cursor-pointer border border-white/10 bg-[#141029]"
                  >
                    {city.image && (
                      <img
                        src={city.image}
                        alt={city.name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        onError={(e) => { e.target.style.display = 'none' }}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                    <button
                      onClick={(e) => { e.stopPropagation(); toggleCollection('city', city.id) }}
                      aria-label="Favori şehir"
                      className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md border transition ${
                        isFav ? 'bg-pink-500/80 border-pink-300 text-white' : 'bg-black/40 border-white/20 text-white/80'
                      }`}
                    >
                      {isFav ? '♥' : '♡'}
                    </button>
                    <div className="absolute bottom-3 left-3 right-3">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/15 backdrop-blur-sm text-white/90">
                        {city.region}
                      </span>
                      <h3 className="text-[16px] font-extrabold text-white mt-1 leading-tight">{city.name}</h3>
                      <p className="text-[11.5px] text-white/75 mt-0.5">
                        {city.placeCount} gezi noktası {city.activeEventCount > 0 ? `· ${city.activeEventCount} etkinlik` : ''}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          {/* ═══ 4. YAKINIMDAKİ / ŞEHRİMDEKİ ETKİNLİKLER ═══ */}
          <section className="space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-bold">{homeCity?.name || 'Şehrindeki'} Güncel Etkinlikler</h2>
                <p className="text-[12.5px] text-white/55 mt-0.5">Yalnızca tarihi geçmemiş aktif etkinlikler listelenir</p>
              </div>
              <button onClick={() => onNavigate?.('events')} className="text-[12.5px] font-semibold text-purple-300">
                Etkinlik Modülü →
              </button>
            </div>

            {cityEvents.length === 0 ? (
              <div className="rounded-2xl p-5 bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-[14px] font-semibold text-white">
                    {homeCity?.name} için doğrulanmış güncel etkinlik bulunmuyor.
                  </p>
                  <p className="text-[12.5px] text-white/55 mt-1">
                    Süresi dolan kayıtlar otomatik olarak arşivlenir ({eventMeta.expired} geçmiş etkinlik arşivde). Yeni güncel etkinlikleri Yönetim Panelinden ekleyebilir veya arşivi inceleyebilirsin.
                  </p>
                </div>
                <button
                  onClick={() => onNavigate?.('events')}
                  className="px-4 py-2.5 rounded-xl text-[12.5px] font-bold bg-white/10 hover:bg-white/15 border border-white/15 whitespace-nowrap"
                >
                  Etkinlikleri & Arşivi Aç →
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {cityEvents.slice(0, 6).map(ev => {
                  const isFav = favEventSet.has(String(ev.id))
                  return (
                    <div
                      key={ev.id}
                      onClick={() => onOpenPlace?.(ev, ev.cityName)}
                      className="rounded-2xl overflow-hidden bg-white/[0.04] border border-white/10 hover:border-purple-400/40 cursor-pointer transition flex flex-col"
                    >
                      <div className="h-36 relative bg-[#15102b]">
                        {ev.image && <img src={ev.image} alt={ev.name} loading="lazy" className="w-full h-full object-cover" />}
                        <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-black/65 backdrop-blur-md">
                          {formatEventShort(ev.startsAt)}
                        </span>
                        <button
                          onClick={(e) => { e.stopPropagation(); toggleCollection('event', ev.id) }}
                          className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center border ${
                            isFav ? 'bg-pink-500 border-pink-300 text-white' : 'bg-black/50 border-white/20 text-white'
                          }`}
                        >
                          {isFav ? '♥' : '♡'}
                        </button>
                      </div>
                      <div className="p-3.5 flex-1 flex flex-col">
                        <div className="text-[11px] font-semibold text-purple-300">{getCategoryMeta(ev.category).label}</div>
                        <h3 className="text-[14.5px] font-bold mt-0.5 line-clamp-1">{ev.name}</h3>
                        <p className="text-[12px] text-white/55 mt-1 line-clamp-1">{ev.venueName}</p>
                        <div className="mt-auto pt-2.5 flex items-center justify-between text-[12px]">
                          <span className="font-bold text-emerald-300">{ev.price?.isFree ? 'Ücretsiz' : (ev.price?.label || `${ev.price?.from || 0} TL`)}</span>
                          <span className="text-white/50">{ev.cityName}</span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {/* ═══ 5. HAFTA SONU YAPILABİLECEK AKTİVİTELER ═══ */}
          <section className="space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <h2 className="text-lg sm:text-xl font-bold">Hafta Sonu Yapılabilecek Aktiviteler</h2>
                <p className="text-[12.5px] text-white/55 mt-0.5">{homeCity?.name} için doğa, park ve açık hava deneyimleri</p>
              </div>
              <button
                onClick={() => onOpenSearch?.({ cityId: homeCityId, category: 'park' })}
                className="text-[12.5px] font-semibold text-purple-300"
              >
                Daha Fazla →
              </button>
            </div>

            {loadingFeed ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {[1, 2, 3].map(i => <div key={i} className="h-48 rounded-2xl bg-white/[0.04] animate-pulse" />)}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {weekendActivities.map(place => {
                  const cat = getCategoryMeta(place.category)
                  const isFav = favPlaceSet.has(String(place.id))
                  return (
                    <div
                      key={place.id}
                      onClick={() => onOpenPlace?.(place, homeCity?.name)}
                      className="group rounded-2xl overflow-hidden bg-white/[0.04] border border-white/10 hover:border-emerald-400/40 cursor-pointer transition"
                    >
                      <div className="h-36 relative bg-[#141128]">
                        {place.image && (
                          <img src={place.image} alt={place.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                        <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-black/60 backdrop-blur-md">
                          {cat.emoji} {cat.label}
                        </span>
                        <button
                          onClick={(e) => { e.stopPropagation(); toggleCollection('place', place.id) }}
                          className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center border ${
                            isFav ? 'bg-pink-500 border-pink-300 text-white' : 'bg-black/45 border-white/20 text-white'
                          }`}
                        >
                          {isFav ? '♥' : '♡'}
                        </button>
                        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11.5px]">
                          <span className="font-semibold text-white/90 truncate">{place.district || place.cityName}</span>
                          <span className="text-amber-300 font-bold">★ {place.rating}</span>
                        </div>
                      </div>
                      <div className="p-3.5">
                        <h3 className="text-[14.5px] font-bold text-white line-clamp-1">{place.name}</h3>
                        <p className="text-[12px] text-white/55 mt-1 line-clamp-2">{place.description}</p>
                        <div className="mt-2.5 flex items-center justify-between text-[11.5px] text-white/50">
                          <span>⏱ {place.duration} dk</span>
                          <span>{place.price?.adult || 'Ücretsiz'}</span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {/* ═══ 6. POPÜLER GEZİ ROTALARI (Gerçek Mekanlardan) ═══ */}
          <section className="space-y-4">
            <div>
              <h2 className="text-lg sm:text-xl font-bold">Popüler Gezi Rotaları</h2>
              <p className="text-[12.5px] text-white/55 mt-0.5">Tek tıkla optimize edilmiş haritalı rotayı aç ve Google Maps’te başlat</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {featuredRoutes.map(rt => (
                <div
                  key={rt.id}
                  onClick={() => onOpenFeaturedRoute?.(rt)}
                  className="group relative h-52 rounded-2xl overflow-hidden cursor-pointer border border-white/10 hover:border-purple-400/50 transition"
                >
                  {rt.image && (
                    <img src={rt.image} alt={rt.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/15" />
                  <div className="absolute top-3 left-3 flex gap-2">
                    <span className="px-2.5 py-1 rounded-full text-[10.5px] font-extrabold bg-purple-600/85 text-white">
                      {rt.badge}
                    </span>
                    <span className="px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-black/55 text-white/90">
                      {rt.cityName}
                    </span>
                  </div>
                  <div className="absolute bottom-3.5 left-3.5 right-3.5">
                    <h3 className="text-[16px] font-extrabold text-white">{rt.title}</h3>
                    <div className="flex items-center justify-between mt-1.5 text-[12px] text-white/75">
                      <span>📍 {rt.stopCount} durak · ~{rt.approxKm} km</span>
                      <span className="font-bold text-purple-300 group-hover:translate-x-0.5 transition">Rotayı Aç →</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* ═══ 7. KULLANICIYA ÖZEL ÖNERİLER ═══ */}
          <section className="space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <h2 className="text-lg sm:text-xl font-bold">Sana Özel Öneriler</h2>
                <p className="text-[12.5px] text-white/55 mt-0.5">
                  {hobbies.length > 0
                    ? `İlgi alanlarına (${hobbies.slice(0, 4).join(', ')}) ve seçili şehrine göre sıralandı`
                    : `${homeCity?.name} için en yüksek puanlı gezi noktaları`}
                </p>
              </div>
              <button onClick={() => onNavigate?.('profile')} className="text-[12.5px] font-semibold text-purple-300">
                İlgi Alanlarını Düzenle →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {personalizedPlaces.map(place => {
                const isFav = favPlaceSet.has(String(place.id))
                return (
                  <div
                    key={place.id}
                    onClick={() => onOpenPlace?.(place, homeCity?.name)}
                    className="flex gap-3 p-3 rounded-2xl bg-white/[0.04] border border-white/10 hover:border-purple-400/40 cursor-pointer transition"
                  >
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#18122f] flex-shrink-0">
                      {place.image && <img src={place.image} alt={place.name} loading="lazy" className="w-full h-full object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1 flex flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-[13.5px] font-bold text-white line-clamp-1">{place.name}</h3>
                        <button
                          onClick={(e) => { e.stopPropagation(); toggleCollection('place', place.id) }}
                          className={`text-[14px] ${isFav ? 'text-pink-400' : 'text-white/40 hover:text-white'}`}
                        >
                          {isFav ? '♥' : '♡'}
                        </button>
                      </div>
                      <p className="text-[11.5px] text-white/55 line-clamp-2 mt-0.5">{place.description}</p>
                      <div className="mt-auto pt-1.5 flex items-center justify-between text-[11px] text-white/55">
                        <span>{getCategoryMeta(place.category).emoji} {getCategoryMeta(place.category).label}</span>
                        <span className="text-amber-300 font-bold">★ {place.rating}</span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          {/* ═══ 8. KATEGORİLERE GÖRE KEŞİF ═══ */}
          <section className="space-y-4">
            <div>
              <h2 className="text-lg sm:text-xl font-bold">Kategorilere Göre Keşfet</h2>
              <p className="text-[12.5px] text-white/55 mt-0.5">İlgi alanına göre Türkiye genelinde filtrele</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {DISCOVER_CATEGORIES.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => onOpenSearch?.({ category: cat.id, cityId: homeCityId })}
                  className={`p-4 rounded-2xl bg-gradient-to-br ${cat.gradient} border border-white/10 hover:border-white/25 text-left transition active:scale-[0.98]`}
                >
                  <div className="text-2xl mb-2">{cat.emoji}</div>
                  <div className="text-[14px] font-bold text-white">{cat.label}</div>
                  <div className="text-[11px] text-white/60 mt-0.5">Keşfet →</div>
                </button>
              ))}
            </div>
          </section>

          {/* ═══ 9. SON KEŞFEDİLEN YERLER ═══ */}
          <section className="space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <h2 className="text-lg sm:text-xl font-bold">Son Keşfedilen Yerler</h2>
                <p className="text-[12.5px] text-white/55 mt-0.5">Son incelediğin gezi noktaları ve etkinlikler</p>
              </div>
              {history.length > 0 && (
                <button onClick={() => onNavigate?.('profile')} className="text-[12.5px] font-semibold text-purple-300">
                  Tüm Geçmiş →
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <div className="rounded-2xl p-5 bg-white/[0.03] border border-white/10 text-[13px] text-white/55">
                Henüz bir yer incelemedin. Yukarıdaki şehirlerden veya önerilerden bir yere tıkladığında keşif geçmişin burada görünür.
              </div>
            ) : (
              <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
                {history.slice(0, 10).map(item => (
                  <button
                    key={`${item.type}-${item.id}`}
                    onClick={() => {
                      if (item.type === 'place') {
                        apiFetch(`/api/places/item/${item.id}`)
                          .then(p => onOpenPlace?.(p, p.cityName))
                          .catch(() => {})
                      }
                    }}
                    className="w-44 flex-shrink-0 rounded-2xl overflow-hidden bg-white/[0.04] border border-white/10 hover:border-purple-400/40 text-left transition"
                  >
                    <div className="h-24 bg-[#17122e]">
                      {item.image && <img src={item.image} alt={item.name} loading="lazy" className="w-full h-full object-cover" />}
                    </div>
                    <div className="p-2.5">
                      <div className="text-[12.5px] font-bold text-white truncate">{item.name}</div>
                      <div className="text-[11px] text-white/50 truncate mt-0.5">{item.cityName || item.cityId}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

        </div>
      </div>
    </div>
  )
}
