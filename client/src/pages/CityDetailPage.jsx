import { useEffect, useMemo, useState } from 'react'
import Sidebar from '../components/Sidebar'
import PlaceDetailPage from './PlaceDetailPage'
import {
  getFavCities,
  toggleFavCity,
  getSavedPlaces,
  toggleSavedPlace,
  getFavEventIds,
  toggleFavEvent,
} from '../lib/storage'

const CAT_LABELS = {
  all: 'Tümü',
  landmark: 'Tarihi',
  museum: 'Müze',
  nature: 'Doğa',
  park: 'Park & Sahil',
  culture: 'Kültür',
  food: 'Lezzet',
  gallery: 'Galeri',
  experience: 'Deneyim',
  shopping: 'Çarşı',
}

export default function CityDetailPage({ city, onBack, onCreateRoute, onNavigate, onBuildRouteFromPlaces }) {
  const [places, setPlaces] = useState([])
  const [events, setEvents] = useState([])
  const [archivedCount, setArchivedCount] = useState(0)
  const [showArchived, setShowArchived] = useState(false)
  const [loading, setLoading] = useState(true)
  const [selectedCat, setSelectedCat] = useState('all')
  const [placeQuery, setPlaceQuery] = useState('')
  const [detailPlace, setDetailPlace] = useState(null)

  const [cityLiked, setCityLiked] = useState(() => (city ? getFavCities().includes(city.id) : false))
  const [savedPlaceIds, setSavedPlaceIds] = useState(() => new Set(getSavedPlaces().map(p => String(p.id))))
  const [favEventIds, setFavEventIds] = useState(() => new Set(getFavEventIds()))
  const [selectedForRoute, setSelectedForRoute] = useState([])

  useEffect(() => {
    if (!city) return
    setCityLiked(getFavCities().includes(city.id))
    setLoading(true)
    const evUrl = `/api/events/${city.id}${showArchived ? '?includePast=1' : ''}`
    Promise.all([
      fetch(`/api/places/${city.id}`).then(r => r.ok ? r.json() : { places: [] }),
      fetch(evUrl).then(r => r.ok ? r.json() : { events: [], archivedCount: 0 }),
    ])
      .then(([pData, eData]) => {
        setPlaces(Array.isArray(pData?.places) ? pData.places : [])
        setEvents(Array.isArray(eData?.events) ? eData.events : [])
        setArchivedCount(eData?.archivedCount || 0)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [city?.id, showArchived])

  const categories = useMemo(() => {
    const set = new Set(places.map(p => p.category).filter(Boolean))
    return ['all', ...set]
  }, [places])

  const filteredPlaces = useMemo(() => {
    let list = places
    if (selectedCat !== 'all') list = list.filter(p => p.category === selectedCat)
    if (placeQuery.trim()) {
      const q = placeQuery.trim().toLocaleLowerCase('tr')
      list = list.filter(p =>
        p.name.toLocaleLowerCase('tr').includes(q) ||
        p.district?.toLocaleLowerCase('tr').includes(q) ||
        p.description?.toLocaleLowerCase('tr').includes(q)
      )
    }
    return list
  }, [places, selectedCat, placeQuery])

  const handleToggleCityFav = () => {
    if (!city) return
    const next = toggleFavCity(city.id)
    setCityLiked(next.includes(city.id))
  }

  const handleTogglePlaceFav = (place) => {
    const next = toggleSavedPlace(place)
    setSavedPlaceIds(new Set(next.map(p => String(p.id))))
  }

  const handleToggleEventFav = (id) => {
    setFavEventIds(new Set(toggleFavEvent(id)))
  }

  const toggleSelectForRoute = (place) => {
    setSelectedForRoute(prev =>
      prev.some(p => p.id === place.id) ? prev.filter(p => p.id !== place.id) : [...prev, place]
    )
  }

  if (!city) {
    return (
      <div className="h-full flex items-center justify-center bg-[#0a0617] text-white/60">
        Şehir bulunamadı
      </div>
    )
  }

  return (
    <div className="h-full flex bg-[#0a0617] text-white overflow-hidden">
      <Sidebar active="cities" onNavigate={onNavigate} eventCount={events.length} />

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-24">
          {/* HERO */}
          <div className="relative h-[280px] sm:h-[320px] overflow-hidden bg-white/[0.04]">
            {city.image && (
              <img
                src={city.image}
                alt={city.name}
                className="w-full h-full object-cover"
                onError={(e) => { e.target.style.display = 'none' }}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0a0617] via-black/45 to-black/30" />

            <div className="absolute top-4 inset-x-4 flex items-center justify-between z-10">
              <button
                onClick={onBack}
                className="h-10 px-3.5 rounded-xl bg-black/50 backdrop-blur-md border border-white/15 text-white text-sm font-semibold flex items-center gap-1.5 active:scale-95 transition"
              >
                ← Geri
              </button>
              <button
                onClick={handleToggleCityFav}
                className="h-10 px-3.5 rounded-xl bg-black/50 backdrop-blur-md border border-white/15 text-white text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition"
              >
                {cityLiked ? '❤️ Favoride' : '🤍 Favorile'}
              </button>
            </div>

            <div className="absolute bottom-5 inset-x-5 z-10">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-purple-300">
                {city.isTour ? 'Bölge Turu' : 'Türkiye · Şehir Rehberi'}
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold mt-1">{city.name}</h1>
              {city.description && <p className="text-white/75 text-sm mt-1 max-w-xl">{city.description}</p>}
              <div className="flex items-center gap-4 mt-3 text-xs font-semibold text-white/80">
                <span>📍 {places.length} Gezilecek Yer</span>
                <span>🎟️ {events.length} {showArchived ? 'Kayıtlı' : 'Aktif'} Etkinlik</span>
              </div>
            </div>
          </div>

          <div className="px-4 lg:px-6 pt-5 space-y-6">
            {/* Hızlı Aksiyon Bar */}
            <div className="flex flex-wrap gap-2.5">
              <button
                onClick={onCreateRoute}
                disabled={places.length === 0 && events.length === 0}
                className="flex-1 sm:flex-none px-5 py-3 rounded-2xl text-sm font-semibold text-white bg-gradient-to-r from-purple-500 via-pink-500 to-blue-500 shadow-lg shadow-purple-500/30 disabled:opacity-40 active:scale-95 transition"
              >
                ✨ Swipe ile Rota Oluştur
              </button>
              {selectedForRoute.length > 0 && onBuildRouteFromPlaces && (
                <button
                  onClick={() => onBuildRouteFromPlaces(selectedForRoute)}
                  className="px-5 py-3 rounded-2xl text-sm font-semibold text-white bg-emerald-500 hover:bg-emerald-600 transition"
                >
                  🗺️ Seçilen {selectedForRoute.length} Yerle Rota Kur →
                </button>
              )}
            </div>

            {/* GEZİLECEK YERLER */}
            <section>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
                <h2 className="text-lg font-bold">Gezilecek Yerler ({filteredPlaces.length})</h2>
                {places.length > 0 && (
                  <input
                    type="text"
                    value={placeQuery}
                    onChange={(e) => setPlaceQuery(e.target.value)}
                    placeholder="Mekan veya ilçe ara..."
                    className="sm:w-64 px-3.5 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white placeholder-white/40 outline-none focus:border-purple-400"
                  />
                )}
              </div>

              {categories.length > 1 && (
                <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-3">
                  {categories.map(cat => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCat(cat)}
                      className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                        selectedCat === cat
                          ? 'bg-purple-500 text-white border-purple-400'
                          : 'bg-white/[0.04] text-white/65 border-white/10 hover:text-white'
                      }`}
                    >
                      {CAT_LABELS[cat] || cat}
                    </button>
                  ))}
                </div>
              )}

              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {[1, 2, 3].map(i => <div key={i} className="h-44 rounded-2xl bg-white/[0.04] animate-pulse" />)}
                </div>
              ) : filteredPlaces.length === 0 ? (
                <div className="rounded-2xl p-6 bg-white/[0.03] border border-white/10 text-center">
                  <p className="text-2xl mb-2">🗺️</p>
                  <p className="font-semibold text-white">
                    {places.length === 0 ? `${city.name} için mekan verisi henüz eklenmemiş` : 'Filtreye uygun mekan bulunamadı'}
                  </p>
                  <p className="text-xs text-white/55 mt-1 max-w-md mx-auto">
                    {places.length === 0
                      ? 'Doğrulanmamış sahte mekan üretilmedi. Yönetim Paneli üzerinden bu şehre gerçek mekanlar ekleyebilirsin.'
                      : 'Arama kelimesini veya kategoriyi değiştirerek tekrar dene.'}
                  </p>
                  {places.length === 0 && (
                    <button
                      onClick={() => onNavigate?.('admin')}
                      className="mt-4 px-4 py-2 rounded-xl bg-purple-500/20 border border-purple-400/35 text-purple-200 text-xs font-semibold"
                    >
                      + Yönetim Panelinden Mekan Ekle
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredPlaces.map(place => {
                    const isFav = savedPlaceIds.has(String(place.id))
                    const isSelected = selectedForRoute.some(p => p.id === place.id)
                    return (
                      <div
                        key={place.id}
                        className="rounded-2xl overflow-hidden bg-white/[0.04] border border-white/10 hover:border-purple-400/40 transition flex flex-col"
                      >
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setDetailPlace(place)}
                          onKeyDown={(e) => { if (e.key === 'Enter') setDetailPlace(place) }}
                          className="relative h-36 bg-white/[0.05] cursor-pointer"
                        >
                          {place.image && (
                            <img
                              src={place.image}
                              alt={place.name}
                              loading="lazy"
                              className="w-full h-full object-cover"
                              onError={(e) => { e.target.style.display = 'none' }}
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleTogglePlaceFav(place) }}
                            className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/55 backdrop-blur-md flex items-center justify-center text-xs"
                            aria-label="Favori"
                          >
                            {isFav ? '❤️' : '🤍'}
                          </button>
                          <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[10.5px]">
                            <span className="px-2 py-0.5 rounded-full bg-black/60 text-purple-200 font-semibold">
                              {CAT_LABELS[place.category] || place.category}
                            </span>
                            {place.rating && <span className="text-amber-300 font-bold">★ {place.rating}</span>}
                          </div>
                        </div>

                        <div className="p-3.5 flex-1 flex flex-col">
                          <h3
                            onClick={() => setDetailPlace(place)}
                            className="font-bold text-[14.5px] text-white cursor-pointer hover:text-purple-200 truncate"
                          >
                            {place.name}
                          </h3>
                          <p className="text-[11px] text-white/60 mt-1 line-clamp-2 flex-1">{place.description}</p>
                          <div className="flex items-center justify-between text-[10.5px] text-white/45 mt-2">
                            <span>{place.district || place.openTime ? `${place.openTime}–${place.closeTime}` : ''}</span>
                            <span>⏱️ {place.duration} dk</span>
                          </div>
                          <div className="flex gap-2 mt-3 pt-2.5 border-t border-white/[0.06]">
                            <button
                              onClick={() => setDetailPlace(place)}
                              className="flex-1 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-xs font-semibold text-white/85"
                            >
                              Detay
                            </button>
                            <button
                              onClick={() => toggleSelectForRoute(place)}
                              className={`flex-1 py-1.5 rounded-xl text-xs font-semibold border transition ${
                                isSelected
                                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                                  : 'bg-purple-500/15 border-purple-400/30 text-purple-200 hover:bg-purple-500/25'
                              }`}
                            >
                              {isSelected ? '✓ Rotada' : '+ Rotaya Seç'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>

            {/* ŞEHİR ETKİNLİKLERİ */}
            <section>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-lg font-bold">Etkinlikler ({events.length})</h2>
                {archivedCount > 0 && (
                  <button
                    onClick={() => setShowArchived(v => !v)}
                    className="text-xs font-semibold text-purple-300 hover:underline"
                  >
                    {showArchived ? 'Sadece Aktifleri Göster' : `Geçmiş Arşivi Göster (${archivedCount})`}
                  </button>
                )}
              </div>

              {events.length === 0 ? (
                <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 text-xs text-white/55">
                  {archivedCount > 0
                    ? `${city.name} için şu an aktif etkinlik yok (${archivedCount} geçmiş etkinlik arşivde).`
                    : `${city.name} için kayıtlı etkinlik henüz bulunmuyor.`}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {events.slice(0, 10).map(ev => (
                    <div
                      key={ev.id}
                      onClick={() => setDetailPlace(ev)}
                      className="rounded-2xl p-3 bg-white/[0.04] border border-white/10 hover:border-pink-400/40 cursor-pointer flex gap-3 transition"
                    >
                      <div className="w-20 h-20 rounded-xl overflow-hidden bg-white/5 flex-shrink-0">
                        {ev.image && <img src={ev.image} alt={ev.name} loading="lazy" className="w-full h-full object-cover" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-bold text-sm truncate">{ev.name}</h3>
                          <button
                            onClick={(e) => { e.stopPropagation(); handleToggleEventFav(ev.id) }}
                            className="text-xs flex-shrink-0"
                          >
                            {favEventIds.has(ev.id) ? '❤️' : '🤍'}
                          </button>
                        </div>
                        <p className="text-[11px] text-white/55 truncate mt-0.5">{ev.venueName}</p>
                        <div className="flex items-center gap-2 mt-2 text-[10.5px]">
                          <span className="text-purple-300 font-semibold">
                            {new Date(ev.startsAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </span>
                          {ev.isPast && (
                            <span className="px-1.5 py-0.5 rounded bg-white/10 text-white/50 text-[9.5px]">Arşiv</span>
                          )}
                          <span className="ml-auto text-emerald-300 font-semibold">
                            {ev.price?.isFree ? 'Ücretsiz' : `${ev.price?.from} TL`}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>

      {detailPlace && (
        <PlaceDetailPage
          place={detailPlace}
          cityName={city.name}
          onBack={() => setDetailPlace(null)}
          onAddToRoute={!detailPlace.startsAt ? (p) => toggleSelectForRoute(p) : undefined}
        />
      )}
    </div>
  )
}
