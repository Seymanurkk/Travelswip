import { useEffect, useState, useCallback } from 'react'
import Sidebar from '../components/Sidebar'
import PlaceDetailPage from './PlaceDetailPage'
import { addToLikedPool, toggleFavoritePlace, isPlaceFavorited } from '../lib/storage'

const PLACE_CATEGORIES = [
  { key: 'all', label: 'Tümü' },
  { key: 'landmark', label: '🏛️ Tarihi Yer' },
  { key: 'museum', label: '🖼️ Müze' },
  { key: 'park', label: '🌳 Park & Doğa' },
  { key: 'nature', label: '🌿 Doğal Güzellik' },
  { key: 'experience', label: '✨ Deneyim' },
  { key: 'gallery', label: '🎨 Galeri' },
  { key: 'shopping', label: '🛍️ Alışveriş' },
  { key: 'culture', label: '🎭 Kültür' },
  { key: 'food', label: '🍽️ Lezzet' },
  { key: 'concert', label: '🎵 Konser' },
  { key: 'festival', label: '🎉 Festival' },
  { key: 'workshop', label: '🎨 Workshop' },
  { key: 'exhibition', label: '🖼️ Sergi' },
]

export default function SearchPage({
  initialQuery = '',
  initialCategory = 'all',
  initialCityId = 'all',
  onCitySelect,
  onNavigate,
  onQuickRoute,
}) {
  const [query, setQuery] = useState(initialQuery)
  const [cityId, setCityId] = useState(initialCityId)
  const [category, setCategory] = useState(initialCategory)
  const [freeOnly, setFreeOnly] = useState(false)
  const [maxPrice, setMaxPrice] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [tab, setTab] = useState('all') // all | cities | places | events
  const [userGeo, setUserGeo] = useState(null)
  const [geoLoading, setGeoLoading] = useState(false)

  const [citiesList, setCitiesList] = useState([])
  const [results, setResults] = useState({ cities: [], places: [], events: [], counts: { total: 0, cities: 0, places: 0, events: 0 } })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [detailPlace, setDetailPlace] = useState(null)
  const [favTick, setFavTick] = useState(0)

  useEffect(() => {
    fetch('/api/places/cities?includeTours=0')
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setCitiesList(Array.isArray(data) ? data : []))
      .catch(() => {})
  }, [])

  const runSearch = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (query.trim()) params.set('q', query.trim())
      if (cityId !== 'all') params.set('cityId', cityId)
      if (category !== 'all') params.set('category', category)
      if (freeOnly) params.set('free', '1')
      if (maxPrice !== '') params.set('maxPrice', maxPrice)
      if (fromDate) params.set('from', fromDate)
      if (toDate) params.set('to', toDate)
      if (tab !== 'all') params.set('type', tab)
      if (userGeo) {
        params.set('lat', String(userGeo.lat))
        params.set('lng', String(userGeo.lng))
      }
      params.set('limit', '60')

      const res = await fetch(`/api/search?${params.toString()}`)
      if (!res.ok) throw new Error('Arama başarısız')
      const data = await res.json()
      setResults(data)
    } catch {
      setError('Arama sonuçları alınamadı. Sunucunun çalıştığından emin olun.')
    } finally {
      setLoading(false)
    }
  }, [query, cityId, category, freeOnly, maxPrice, fromDate, toDate, tab, userGeo])

  useEffect(() => {
    const t = setTimeout(runSearch, 220)
    return () => clearTimeout(t)
  }, [runSearch])

  const handleNearMe = () => {
    if (userGeo) {
      setUserGeo(null)
      return
    }
    if (!navigator.geolocation) {
      setError('Tarayıcınız konum özelliğini desteklemiyor.')
      return
    }
    setGeoLoading(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserGeo({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setGeoLoading(false)
      },
      () => {
        setGeoLoading(false)
        setError('Konum izni alınamadı.')
      },
      { timeout: 8000 }
    )
  }

  const resetFilters = () => {
    setQuery('')
    setCityId('all')
    setCategory('all')
    setFreeOnly(false)
    setMaxPrice('')
    setFromDate('')
    setToDate('')
    setUserGeo(null)
    setTab('all')
  }

  return (
    <div className="h-full flex bg-[#0a0617] text-white overflow-hidden">
      <Sidebar active="search" onNavigate={onNavigate} />

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* ÜST ARAMA & FİLTRE BARI */}
        <div className="flex-shrink-0 px-4 lg:px-6 pt-4 pb-3 border-b border-white/[0.06] bg-[#0a0617]/90 backdrop-blur-xl space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="flex-1 flex items-center gap-2.5 px-4 py-2.5 rounded-2xl border border-white/15 bg-white/[0.05] focus-within:border-purple-400/60 transition">
              <svg className="w-4 h-4 text-white/50 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Şehir, ilçe, mekan, etkinlik veya etiket ara..."
                className="flex-1 bg-transparent text-[13.5px] text-white placeholder-white/40 outline-none"
              />
              {query && (
                <button onClick={() => setQuery('')} className="text-white/50 hover:text-white text-xs px-1">✕</button>
              )}
            </div>
            <button
              onClick={handleNearMe}
              disabled={geoLoading}
              className={`px-3.5 py-2.5 rounded-2xl text-[12px] font-semibold border transition flex-shrink-0 flex items-center gap-1.5 ${
                userGeo
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-white/[0.05] border-white/10 text-white/80 hover:bg-white/[0.09]'
              }`}
            >
              <span>📍</span>
              <span className="hidden sm:inline">{geoLoading ? 'Alınıyor...' : userGeo ? 'Yakınımdakiler ✓' : 'Yakınımda'}</span>
            </button>
          </div>

          {/* Filtre Kontrolleri */}
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={cityId}
              onChange={(e) => setCityId(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 text-[12px] text-white outline-none"
            >
              <option value="all" className="bg-[#0b1020]">Tüm 81 İl</option>
              {citiesList.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#0b1020]">
                  {c.plateCode ? `${c.plateCode} - ` : ''}{c.name} ({c.placeCount})
                </option>
              ))}
            </select>

            <select
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 text-[12px] text-white outline-none"
            >
              <option value="" className="bg-[#0b1020]">Bütçe: Tümü</option>
              <option value="0" className="bg-[#0b1020]">Ücretsiz</option>
              <option value="1" className="bg-[#0b1020]">Ekonomik (₺)</option>
              <option value="2" className="bg-[#0b1020]">Orta (₺₺)</option>
            </select>

            <button
              onClick={() => setFreeOnly((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-[12px] font-semibold border transition ${
                freeOnly
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-white/[0.05] border-white/10 text-white/70'
              }`}
            >
              Ücretsiz
            </button>

            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              title="Başlangıç tarihi"
              className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 text-[11.5px] text-white outline-none"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              title="Bitiş tarihi"
              className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 text-[11.5px] text-white outline-none"
            />

            {(query || cityId !== 'all' || category !== 'all' || freeOnly || maxPrice !== '' || fromDate || toDate || userGeo) && (
              <button
                onClick={resetFilters}
                className="px-3 py-1.5 rounded-xl text-[11.5px] text-purple-300 hover:text-white transition"
              >
                Temizle
              </button>
            )}
          </div>

          {/* Kategori Çipleri */}
          <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
            {PLACE_CATEGORIES.map((c) => (
              <button
                key={c.key}
                onClick={() => setCategory(c.key)}
                className={`flex-shrink-0 px-3 py-1 rounded-full text-[11.5px] font-semibold border transition ${
                  category === c.key
                    ? 'bg-purple-500/25 border-purple-400/60 text-white'
                    : 'bg-white/[0.04] border-white/10 text-white/65 hover:text-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {/* Tip Sekmeleri */}
          <div className="flex items-center gap-2">
            {[
              { key: 'all', label: `Tümü (${results.counts?.total || 0})` },
              { key: 'cities', label: `Şehirler (${results.counts?.cities || 0})` },
              { key: 'places', label: `Yerler (${results.counts?.places || 0})` },
              { key: 'events', label: `Etkinlikler (${results.counts?.events || 0})` },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`px-3 py-1.5 rounded-xl text-[12px] font-semibold transition ${
                  tab === t.key
                    ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white'
                    : 'bg-white/[0.05] text-white/65 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* SONUÇLAR */}
        <div className="flex-1 overflow-y-auto px-4 lg:px-6 py-4 space-y-6">
          {error && (
            <div className="p-4 rounded-2xl bg-red-500/10 border border-red-400/30 text-red-200 text-[13px] flex items-center justify-between">
              <span>{error}</span>
              <button onClick={runSearch} className="px-3 py-1 rounded-lg bg-red-500/25 text-white text-xs font-semibold">
                Tekrar Dene
              </button>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="skeleton h-[150px] rounded-2xl" />
              ))}
            </div>
          ) : results.counts?.total === 0 ? (
            <div className="py-16 text-center space-y-2">
              <div className="text-4xl">🔍</div>
              <h3 className="text-[16px] font-bold text-white">Sonuç bulunamadı</h3>
              <p className="text-[12.5px] text-white/55 max-w-sm mx-auto">
                Farklı bir anahtar kelime deneyin veya filtreleri genişletin.
              </p>
              <button
                onClick={resetFilters}
                className="mt-3 px-4 py-2 rounded-xl bg-purple-500/25 border border-purple-400/40 text-purple-200 text-xs font-semibold"
              >
                Filtreleri Sıfırla
              </button>
            </div>
          ) : (
            <>
              {/* ŞEHİRLER */}
              {results.cities?.length > 0 && (
                <section>
                  <h2 className="text-[15px] font-bold text-white mb-3">
                    Şehirler ({results.cities.length})
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {results.cities.slice(0, tab === 'cities' ? 60 : 8).map((c) => (
                      <button
                        key={c.id}
                        onClick={() => onCitySelect?.(c)}
                        className="group text-left rounded-2xl overflow-hidden border border-white/10 bg-white/[0.04] hover:border-purple-400/50 transition"
                      >
                        <div className="relative h-24 bg-white/[0.05] overflow-hidden">
                          {c.image && (
                            <img src={c.image} alt={c.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" onError={(e) => { e.target.style.display = 'none' }} />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                          {c.plateCode && (
                            <span className="absolute top-2 left-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/60 text-white/90">
                              {c.plateCode}
                            </span>
                          )}
                          {c.distanceKm != null && (
                            <span className="absolute top-2 right-2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/30 text-emerald-200">
                              {c.distanceKm} km
                            </span>
                          )}
                          <p className="absolute bottom-2 left-2.5 right-2.5 text-[14px] font-bold text-white truncate">
                            {c.name}
                          </p>
                        </div>
                        <div className="px-2.5 py-2 flex items-center justify-between text-[10.5px] text-white/60">
                          <span>{c.region}</span>
                          <span className={c.placeCount > 0 ? 'text-purple-300 font-semibold' : 'text-white/35'}>
                            {c.placeCount > 0 ? `${c.placeCount} yer` : 'Yakında'}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* MEKANLAR */}
              {results.places?.length > 0 && (
                <section>
                  <h2 className="text-[15px] font-bold text-white mb-3">
                    Gezilecek Yerler ({results.places.length})
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {results.places.map((p) => {
                      const fav = favTick >= 0 && isPlaceFavorited(p.id)
                      return (
                        <div
                          key={p.id}
                          onClick={() => setDetailPlace(p)}
                          className="group rounded-2xl overflow-hidden border border-white/10 bg-white/[0.04] hover:border-purple-400/45 transition cursor-pointer flex gap-3 p-2.5"
                        >
                          <div className="relative w-24 h-24 rounded-xl overflow-hidden bg-white/[0.05] flex-shrink-0">
                            {p.image ? (
                              <img src={p.image} alt={p.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition" onError={(e) => { e.target.style.display = 'none' }} />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[10px] text-white/30">Görsel yok</div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0 flex flex-col">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-[10px] text-purple-300 font-semibold uppercase tracking-wide">
                                  {p.cityName}{p.district ? ` · ${p.district}` : ''}
                                </p>
                                <h3 className="text-[14px] font-bold text-white truncate">{p.name}</h3>
                              </div>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  toggleFavoritePlace(p)
                                  setFavTick((v) => v + 1)
                                }}
                                className={`text-sm px-1 ${fav ? 'text-pink-400' : 'text-white/40 hover:text-pink-300'}`}
                                aria-label="Favori"
                              >
                                {fav ? '♥' : '♡'}
                              </button>
                            </div>
                            <p className="text-[11.5px] text-white/60 line-clamp-2 mt-1 flex-1">{p.description}</p>
                            <div className="flex items-center gap-2 text-[10.5px] text-white/50 mt-2">
                              {p.rating && <span className="text-amber-300 font-semibold">★ {p.rating}</span>}
                              {p.duration && <span>· {p.duration} dk</span>}
                              {p.distanceKm != null && <span className="text-emerald-300">· {p.distanceKm} km</span>}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </section>
              )}

              {/* ETKİNLİKLER */}
              {results.events?.length > 0 && (
                <section>
                  <h2 className="text-[15px] font-bold text-white mb-3">
                    Etkinlikler ({results.events.length})
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {results.events.map((ev) => (
                      <div
                        key={ev.id}
                        onClick={() => setDetailPlace(ev)}
                        className="rounded-2xl overflow-hidden border border-white/10 bg-white/[0.04] hover:border-pink-400/45 transition cursor-pointer flex gap-3 p-2.5"
                      >
                        <div className="w-24 h-24 rounded-xl overflow-hidden bg-white/[0.05] flex-shrink-0">
                          {ev.image && <img src={ev.image} alt={ev.name} loading="lazy" className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none' }} />}
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col">
                          <p className="text-[10px] text-pink-300 font-semibold uppercase">
                            {ev.cityName} · {ev.category}
                          </p>
                          <h3 className="text-[13.5px] font-bold text-white line-clamp-2 leading-snug">{ev.name}</h3>
                          <p className="text-[11px] text-white/55 truncate mt-1">{ev.venueName}</p>
                          <div className="flex items-center justify-between text-[10.5px] text-white/60 mt-auto pt-1.5">
                            <span>{new Date(ev.startsAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}</span>
                            <span className="text-emerald-300 font-semibold">
                              {ev.price?.isFree ? 'Ücretsiz' : ev.price?.from ? `${ev.price.from} TL` : ''}
                            </span>
                          </div>
                        </div>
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
          cityName={detailPlace.cityName || ''}
          onBack={() => setDetailPlace(null)}
          onAddToRoute={(p) => {
            addToLikedPool([p], p.cityId)
            const matchedCity = citiesList.find((c) => c.id === p.cityId) || { id: p.cityId, name: p.cityName || p.cityId }
            onQuickRoute?.(matchedCity, [p])
          }}
        />
      )}
    </div>
  )
}
