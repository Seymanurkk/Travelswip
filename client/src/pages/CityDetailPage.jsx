import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import { apiFetch, getCategoryMeta } from '../lib/api'
import Sidebar from '../components/Sidebar'

export default function CityDetailPage({
  city,
  onBack,
  onCreateRoute,
  onNavigate,
  onOpenPlace,
  onBuildRouteWithPlaces,
}) {
  const { favCities, favPlaces, toggleCollection, recordHistory } = useApp()
  const [places, setPlaces] = useState([])
  const [events, setEvents] = useState([])
  const [eventMeta, setEventMeta] = useState({ activeCount: 0, expiredCount: 0 })
  const [loading, setLoading] = useState(true)
  const [category, setCategory] = useState('all')
  const [district, setDistrict] = useState('all')
  const [query, setQuery] = useState('')
  const [selectedIds, setSelectedIds] = useState([])
  const [shareMsg, setShareMsg] = useState('')

  const isCityFav = useMemo(() => favCities.some(id => String(id) === String(city?.id)), [favCities, city?.id])
  const favPlaceSet = useMemo(() => new Set(favPlaces.map(String)), [favPlaces])

  useEffect(() => {
    if (!city?.id) return
    setLoading(true)
    setCategory('all')
    setDistrict('all')
    setSelectedIds([])

    Promise.all([
      apiFetch(`/api/places/${city.id}`).catch(() => ({ places: [] })),
      apiFetch(`/api/events/${city.id}`).catch(() => ({ events: [], meta: { activeCount: 0, expiredCount: 0 } })),
    ]).then(([plData, evData]) => {
      setPlaces(Array.isArray(plData?.places) ? plData.places : [])
      setEvents(Array.isArray(evData?.events) ? evData.events : [])
      setEventMeta(evData?.meta || { activeCount: 0, expiredCount: 0 })
      setLoading(false)
    })
  }, [city?.id])

  const categories = useMemo(
    () => [...new Set(places.map(p => p.category).filter(Boolean))],
    [places]
  )
  const districts = useMemo(
    () => [...new Set(places.map(p => p.district).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr')),
    [places]
  )

  const filteredPlaces = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr')
    return places.filter(p => {
      if (category !== 'all' && p.category !== category) return false
      if (district !== 'all' && p.district !== district) return false
      if (q) {
        return (
          p.name.toLocaleLowerCase('tr').includes(q) ||
          (p.description || '').toLocaleLowerCase('tr').includes(q) ||
          (p.district || '').toLocaleLowerCase('tr').includes(q)
        )
      }
      return true
    })
  }, [places, category, district, query])

  const toggleSelectForRoute = (id) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  const handleDirectRoute = () => {
    const chosen = places.filter(p => selectedIds.includes(p.id))
    if (chosen.length === 0) return
    onBuildRouteWithPlaces?.(city, chosen)
  }

  const handleShare = async () => {
    const text = `${city?.name} — ${places.length} gezi noktası | TravelSwipe`
    try {
      if (navigator.share) await navigator.share({ title: text, url: window.location.href })
      else {
        await navigator.clipboard.writeText(`${text} ${window.location.href}`)
        setShareMsg('Bağlantı kopyalandı')
        setTimeout(() => setShareMsg(''), 2000)
      }
    } catch {}
  }

  if (!city) {
    return (
      <div className="h-full flex items-center justify-center bg-[#090614] text-white/60">
        Şehir seçilmedi.
      </div>
    )
  }

  return (
    <div className="h-full flex bg-[#090614] text-white overflow-hidden">
      <Sidebar active="cities" onNavigate={onNavigate} />

      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-28">
          {/* HERO */}
          <div className="relative h-[300px] sm:h-[340px] overflow-hidden">
            {city.image && (
              <img
                src={city.image}
                alt={city.name}
                className="w-full h-full object-cover"
                onError={(e) => { e.target.style.display = 'none' }}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#090614] via-black/45 to-black/35" />

            {/* Üst Bar */}
            <div className="absolute top-0 left-0 right-0 px-4 sm:px-6 pt-4 flex items-center justify-between z-10">
              <button
                onClick={onBack}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-black/50 backdrop-blur-md border border-white/15 text-[13px] font-semibold text-white hover:bg-black/65 transition"
              >
                ← Geri
              </button>

              <div className="flex items-center gap-2">
                {shareMsg && (
                  <span className="text-[11px] bg-emerald-500/80 text-white px-2.5 py-1 rounded-lg font-semibold">
                    {shareMsg}
                  </span>
                )}
                <button
                  onClick={handleShare}
                  className="px-3 py-2 rounded-xl bg-black/50 backdrop-blur-md border border-white/15 text-[12.5px] font-semibold"
                >
                  Paylaş
                </button>
                <button
                  onClick={() => toggleCollection('city', city.id)}
                  className={`px-3 py-2 rounded-xl backdrop-blur-md border text-[12.5px] font-semibold transition ${
                    isCityFav
                      ? 'bg-pink-500/80 border-pink-300 text-white'
                      : 'bg-black/50 border-white/15 text-white'
                  }`}
                >
                  {isCityFav ? '♥ Favori' : '♡ Favorile'}
                </button>
              </div>
            </div>

            {/* Şehir Başlık */}
            <div className="absolute bottom-5 left-4 right-4 sm:left-8 sm:right-8 max-w-5xl mx-auto">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                {city.plateCode && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-purple-600/80 text-white">
                    Plaka {city.plateCode}
                  </span>
                )}
                {city.region && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/15 backdrop-blur-md text-white/90">
                    {city.region}
                  </span>
                )}
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">{city.name}</h1>
              {city.description && (
                <p className="text-[13.5px] text-white/75 mt-1 max-w-2xl">{city.description}</p>
              )}
              <div className="flex flex-wrap gap-3 mt-3 text-[12.5px] font-semibold text-white/85">
                <span>📍 {places.length} Gezi Noktası</span>
                <span>🎟️ {eventMeta.activeCount} Aktif Etkinlik</span>
                {districts.length > 0 && <span>🏘️ {districts.length} İlçe</span>}
              </div>
            </div>
          </div>

          {/* ANA İÇERİK */}
          <div className="max-w-5xl mx-auto px-4 sm:px-8 pt-6 space-y-8">
            {/* CTA BAR */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={onCreateRoute}
                disabled={places.length === 0}
                className="px-5 py-3 rounded-2xl font-bold text-[13.5px] text-white disabled:opacity-40 transition active:scale-95"
                style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)' }}
              >
                ✨ Swipe ile Keşfet & Rota Oluştur
              </button>

              {selectedIds.length > 0 && (
                <button
                  onClick={handleDirectRoute}
                  className="px-5 py-3 rounded-2xl font-bold text-[13.5px] bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition active:scale-95"
                >
                  🧭 Seçilen {selectedIds.length} Yerle Rota Oluştur →
                </button>
              )}

              {places.length >= 2 && selectedIds.length === 0 && (
                <button
                  onClick={() => onBuildRouteWithPlaces?.(city, places.slice(0, 5))}
                  className="px-4 py-3 rounded-2xl font-semibold text-[13px] bg-white/[0.07] border border-white/12 hover:bg-white/[0.12] transition"
                >
                  ⚡ En Popüler 5 Yerle Hızlı Rota
                </button>
              )}
            </div>

            {/* GEZİLECEK YERLER */}
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold">Gezilecek Yerler</h2>
                  <p className="text-[12.5px] text-white/55">
                    Detay için karta tıkla veya "+ Rota" ile manuel rota havuzuna ekle.
                  </p>
                </div>

                {places.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Bu şehirde ara..."
                      className="px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-[13px] text-white placeholder-white/40 outline-none focus:border-purple-400"
                    />
                    {districts.length > 0 && (
                      <select
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-[13px] text-white outline-none"
                      >
                        <option value="all" className="bg-[#120d26]">Tüm İlçeler</option>
                        {districts.map(d => (
                          <option key={d} value={d} className="bg-[#120d26]">{d}</option>
                        ))}
                      </select>
                    )}
                  </div>
                )}
              </div>

              {/* Kategori Filtresi */}
              {categories.length > 0 && (
                <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  <button
                    onClick={() => setCategory('all')}
                    className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold border whitespace-nowrap ${
                      category === 'all'
                        ? 'bg-purple-500/25 border-purple-400/50 text-purple-100'
                        : 'bg-white/[0.04] border-white/10 text-white/60'
                    }`}
                  >
                    Tümü ({places.length})
                  </button>
                  {categories.map(catId => {
                    const meta = getCategoryMeta(catId)
                    return (
                      <button
                        key={catId}
                        onClick={() => setCategory(catId)}
                        className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold border whitespace-nowrap ${
                          category === catId
                            ? 'bg-purple-500/25 border-purple-400/50 text-purple-100'
                            : 'bg-white/[0.04] border-white/10 text-white/60'
                        }`}
                      >
                        {meta.emoji} {meta.label}
                      </button>
                    )
                  })}
                </div>
              )}

              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[1,2,3,4,5,6].map(i => <div key={i} className="h-56 rounded-2xl bg-white/[0.04] animate-pulse" />)}
                </div>
              ) : places.length === 0 ? (
                <div className="rounded-2xl p-6 bg-white/[0.03] border border-amber-400/25 space-y-2">
                  <div className="text-[15px] font-bold text-amber-200">
                    {city.name} için doğrulanmış gezi noktası henüz eklenmedi
                  </div>
                  <p className="text-[13px] text-white/65 leading-relaxed">
                    TravelSwipe sahte veya doğrulanmamış mekan/adres/koordinat üretmez. Bu şehir sistemde 81 il kapsamında kayıtlıdır; Yönetim Paneli üzerinden gerçek koordinat ve bilgilerle gezi noktaları ekleyebilirsin.
                  </p>
                  <button
                    onClick={() => onNavigate?.('admin')}
                    className="mt-2 px-4 py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[12.5px] font-bold"
                  >
                    Yönetim Panelinde Veri Ekle →
                  </button>
                </div>
              ) : filteredPlaces.length === 0 ? (
                <div className="rounded-2xl p-6 text-center bg-white/[0.03] border border-white/10 text-white/60 text-[13px]">
                  Seçili filtrelerle eşleşen mekan bulunamadı.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredPlaces.map(place => {
                    const cat = getCategoryMeta(place.category)
                    const isFav = favPlaceSet.has(String(place.id))
                    const isPicked = selectedIds.includes(place.id)
                    return (
                      <div
                        key={place.id}
                        onClick={() => {
                          recordHistory({ ...place, type: 'place', cityName: city.name })
                          onOpenPlace?.(place, city.name)
                        }}
                        className={`rounded-2xl overflow-hidden bg-white/[0.04] border transition cursor-pointer flex flex-col ${
                          isPicked ? 'border-emerald-400/70 ring-1 ring-emerald-400/40' : 'border-white/10 hover:border-purple-400/40'
                        }`}
                      >
                        <div className="h-40 relative bg-[#141029]">
                          {place.image ? (
                            <img src={place.image} alt={place.name} loading="lazy" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-white/30 text-[12px]">
                              Görsel bekleniyor
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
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
                            <span className="text-white/85 font-semibold truncate">{place.district || place.openHours || ''}</span>
                            <span className="text-amber-300 font-bold">★ {place.rating}</span>
                          </div>
                        </div>

                        <div className="p-3.5 flex-1 flex flex-col">
                          <h3 className="text-[15px] font-bold text-white line-clamp-1">{place.name}</h3>
                          <p className="text-[12px] text-white/60 mt-1 line-clamp-2">{place.description}</p>

                          <div className="mt-auto pt-3 flex items-center justify-between gap-2">
                            <span className="text-[11.5px] text-white/55">
                              ⏱ {place.duration} dk · {place.price?.adult || 'Ücretsiz'}
                            </span>
                            <button
                              onClick={(e) => { e.stopPropagation(); toggleSelectForRoute(place.id) }}
                              className={`px-2.5 py-1 rounded-lg text-[11.5px] font-bold transition ${
                                isPicked
                                  ? 'bg-emerald-500 text-slate-950'
                                  : 'bg-purple-500/20 text-purple-200 border border-purple-400/35 hover:bg-purple-500/35'
                              }`}
                            >
                              {isPicked ? '✓ Seçildi' : '+ Rota'}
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
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">{city.name} Etkinlikleri</h2>
                <button onClick={() => onNavigate?.('events')} className="text-[12.5px] font-semibold text-purple-300">
                  Tüm Etkinlikler →
                </button>
              </div>
              {events.length === 0 ? (
                <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 text-[13px] text-white/60 flex flex-wrap items-center justify-between gap-3">
                  <span>
                    {city.name} için şu an aktif etkinlik bulunmuyor
                    {eventMeta.expiredCount > 0 ? ` (${eventMeta.expiredCount} geçmiş kayıt arşivde).` : '.'}
                  </span>
                  <button
                    onClick={() => onNavigate?.('events')}
                    className="text-purple-300 font-semibold text-[12.5px]"
                  >
                    Etkinlik Modülünü Aç →
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {events.slice(0, 6).map(ev => (
                    <div
                      key={ev.id}
                      onClick={() => onOpenPlace?.(ev, city.name)}
                      className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 hover:border-purple-400/40 cursor-pointer flex gap-3"
                    >
                      {ev.image && <img src={ev.image} alt={ev.name} className="w-20 h-20 rounded-xl object-cover flex-shrink-0" />}
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold text-purple-300">{getCategoryMeta(ev.category).label}</div>
                        <h3 className="text-[14px] font-bold truncate">{ev.name}</h3>
                        <p className="text-[12px] text-white/55 truncate mt-0.5">{ev.venueName}</p>
                        <div className="text-[11.5px] text-emerald-300 font-semibold mt-1">
                          {ev.price?.isFree ? 'Ücretsiz' : (ev.price?.label || `${ev.price?.from || 0} TL`)}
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
    </div>
  )
}
