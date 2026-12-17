import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import { apiFetch, getCategoryMeta } from '../lib/api'
import Sidebar from '../components/Sidebar'

export default function SearchPage({ initialParams = {}, onNavigate, onCitySelect, onOpenPlace }) {
  const { cities, favPlaces, toggleCollection } = useApp()

  const [query, setQuery] = useState(initialParams.q || '')
  const [type, setType] = useState(initialParams.type || 'all')
  const [cityId, setCityId] = useState(initialParams.cityId || 'all')
  const [district, setDistrict] = useState('')
  const [category, setCategory] = useState(initialParams.category || 'all')
  const [freeOnly, setFreeOnly] = useState(false)
  const [maxPrice, setMaxPrice] = useState('')
  const [geo, setGeo] = useState(null)
  const [radiusKm, setRadiusKm] = useState('25')
  const [geoLoading, setGeoLoading] = useState(false)
  const [geoError, setGeoError] = useState('')

  const [results, setResults] = useState({ cities: [], places: [], events: [], totals: { cities: 0, places: 0, events: 0 } })
  const [loading, setLoading] = useState(false)

  const favPlaceSet = useMemo(() => new Set(favPlaces.map(String)), [favPlaces])

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Tarayıcınız konum özelliğini desteklemiyor.')
      return
    }
    setGeoLoading(true)
    setGeoError('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeo({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setGeoLoading(false)
      },
      () => {
        setGeoError('Konum izni alınamadı. Şehir filtresini manuel seçebilirsiniz.')
        setGeoLoading(false)
      },
      { timeout: 8000 }
    )
  }

  useEffect(() => {
    if (initialParams.nearby && !geo) {
      requestLocation()
    }
  }, [initialParams.nearby])

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(() => {
      setLoading(true)
      const params = new URLSearchParams()
      if (query.trim()) params.set('q', query.trim())
      params.set('type', type)
      if (cityId !== 'all') params.set('cityId', cityId)
      if (district.trim()) params.set('district', district.trim())
      if (category !== 'all') params.set('category', category)
      if (freeOnly) params.set('free', '1')
      if (maxPrice !== '') params.set('maxPrice', maxPrice)
      if (geo) {
        params.set('lat', String(geo.lat))
        params.set('lng', String(geo.lng))
        if (radiusKm !== 'all') params.set('radiusKm', radiusKm)
      }

      apiFetch(`/api/places/search?${params.toString()}`)
        .then(data => {
          if (!cancelled) {
            setResults(data)
            setLoading(false)
          }
        })
        .catch(() => { if (!cancelled) setLoading(false) })
    }, 220)

    return () => { cancelled = true; clearTimeout(timer) }
  }, [query, type, cityId, district, category, freeOnly, maxPrice, geo, radiusKm])

  const sortedCities = useMemo(
    () => cities.filter(c => !c.isTour).sort((a, b) => a.name.localeCompare(b.name, 'tr')),
    [cities]
  )

  return (
    <div className="h-full flex bg-[#090614] text-white overflow-hidden">
      <Sidebar active="search" onNavigate={onNavigate} />

      <div className="flex-1 min-w-0 overflow-y-auto overscroll-contain">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-12 space-y-6">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-purple-300">
              GLOBAL ARAMA & YAKINIMDAKİ YERLER
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">Ara & Filtrele</h1>
          </div>

          {/* Arama + Filtre Kartı */}
          <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Şehir, ilçe, mekân adı, kategori veya etiket ara..."
                className="flex-1 px-4 py-3 rounded-xl bg-black/35 border border-white/12 text-[14px] text-white placeholder-white/40 outline-none focus:border-purple-400"
              />
              <button
                onClick={geo ? () => setGeo(null) : requestLocation}
                disabled={geoLoading}
                className={`px-4 py-3 rounded-xl font-bold text-[13px] whitespace-nowrap border transition ${
                  geo
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                    : 'bg-purple-500/25 border-purple-400/40 text-purple-100'
                }`}
              >
                {geoLoading ? 'Konum alınıyor...' : geo ? '📍 Yakınım Aktif (Kapat)' : '📍 Yakınımdakileri Bul'}
              </button>
            </div>

            {geoError && <p className="text-[12px] text-amber-300">{geoError}</p>}

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <select value={type} onChange={(e) => setType(e.target.value)} className="px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-[12.5px]">
                <option value="all" className="bg-[#120d26]">Tümü</option>
                <option value="place" className="bg-[#120d26]">Gezi Noktaları</option>
                <option value="city" className="bg-[#120d26]">Şehirler</option>
                <option value="event" className="bg-[#120d26]">Etkinlikler</option>
              </select>

              <select value={cityId} onChange={(e) => setCityId(e.target.value)} className="px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-[12.5px]">
                <option value="all" className="bg-[#120d26]">Tüm Şehirler</option>
                {sortedCities.map(c => (
                  <option key={c.id} value={c.id} className="bg-[#120d26]">{c.name}</option>
                ))}
              </select>

              <input
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="İlçe (örn. Fatih, Çankaya)"
                className="px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-[12.5px] placeholder-white/40"
              />

              <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-[12.5px]">
                <option value="all" className="bg-[#120d26]">Tüm Kategoriler</option>
                <option value="landmark" className="bg-[#120d26]">Tarihi & İkonik</option>
                <option value="museum" className="bg-[#120d26]">Müze</option>
                <option value="nature" className="bg-[#120d26]">Doğa</option>
                <option value="park" className="bg-[#120d26]">Park & Yürüyüş</option>
                <option value="experience" className="bg-[#120d26]">Aktivite & Deneyim</option>
                <option value="culture" className="bg-[#120d26]">Kültür</option>
                <option value="gallery" className="bg-[#120d26]">Galeri</option>
                <option value="shopping" className="bg-[#120d26]">Çarşı & Alışveriş</option>
                <option value="food" className="bg-[#120d26]">Yerel Lezzet</option>
              </select>

              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Maks. Bütçe (TL)"
                className="px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-[12.5px] placeholder-white/40"
              />

              <label className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-[12.5px] font-semibold cursor-pointer">
                <input type="checkbox" checked={freeOnly} onChange={(e) => setFreeOnly(e.target.checked)} className="accent-purple-500" />
                Ücretsiz
              </label>
            </div>

            {geo && (
              <div className="flex items-center gap-2 text-[12px]">
                <span className="text-white/60">Mesafe yarıçapı:</span>
                {['5', '15', '25', '50', 'all'].map(r => (
                  <button
                    key={r}
                    onClick={() => setRadiusKm(r)}
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      radiusKm === r ? 'bg-emerald-500 text-slate-950' : 'bg-white/[0.06] text-white/70'
                    }`}
                  >
                    {r === 'all' ? 'Tümü' : `${r} km`}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Sonuç Sayacı */}
          <div className="text-[12.5px] text-white/60 font-semibold">
            {loading
              ? 'Aranıyor...'
              : `${results.totals.places} gezi noktası · ${results.totals.cities} şehir · ${results.totals.events} aktif etkinlik bulundu`}
          </div>

          {/* Eşleşen Şehirler */}
          {results.cities.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-[16px] font-bold">Şehirler</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {results.cities.map(c => (
                  <button
                    key={c.id}
                    onClick={() => onCitySelect?.(c)}
                    className="p-3 rounded-2xl bg-white/[0.05] border border-white/10 hover:border-purple-400/50 text-left transition"
                  >
                    <div className="text-[14px] font-bold">{c.name}</div>
                    <div className="text-[11px] text-white/55 mt-0.5">{c.region} · {c.placeCount} yer</div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Eşleşen Gezi Noktaları */}
          {results.places.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-[16px] font-bold">Gezi Noktaları</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {results.places.map(place => {
                  const cat = getCategoryMeta(place.category)
                  const isFav = favPlaceSet.has(String(place.id))
                  return (
                    <div
                      key={place.id}
                      onClick={() => onOpenPlace?.(place, place.cityName)}
                      className="rounded-2xl overflow-hidden bg-white/[0.04] border border-white/10 hover:border-purple-400/45 cursor-pointer transition flex flex-col"
                    >
                      <div className="h-36 relative bg-[#15102b]">
                        {place.image && <img src={place.image} alt={place.name} loading="lazy" className="w-full h-full object-cover" />}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                        <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-black/65">
                          {cat.emoji} {cat.label}
                        </span>
                        {place.distanceKm !== undefined && (
                          <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-500 text-slate-950">
                            {place.distanceKm} km
                          </span>
                        )}
                        <button
                          onClick={(e) => { e.stopPropagation(); toggleCollection('place', place.id) }}
                          className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center border ${
                            isFav ? 'bg-pink-500 border-pink-300 text-white' : 'bg-black/50 border-white/20 text-white'
                          }`}
                        >
                          {isFav ? '♥' : '♡'}
                        </button>
                      </div>
                      <div className="p-3.5">
                        <div className="text-[11px] text-purple-300 font-semibold">
                          {place.cityName}{place.district ? ` · ${place.district}` : ''}
                        </div>
                        <h3 className="text-[15px] font-bold text-white line-clamp-1 mt-0.5">{place.name}</h3>
                        <p className="text-[12px] text-white/60 line-clamp-2 mt-1">{place.description}</p>
                        <div className="mt-2.5 flex justify-between text-[11.5px] text-white/55">
                          <span>⏱ {place.duration} dk · {place.price?.adult || 'Ücretsiz'}</span>
                          <span className="text-amber-300 font-bold">★ {place.rating}</span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {!loading && results.places.length === 0 && results.cities.length === 0 && results.events.length === 0 && (
            <div className="rounded-2xl p-8 text-center bg-white/[0.03] border border-white/10 text-white/60 text-[13.5px]">
              Arama kriterlerinle eşleşen kayıt bulunamadı. Filtreleri genişleterek tekrar dene.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
