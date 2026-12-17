import { useEffect, useState, useCallback } from 'react'
import Sidebar from '../components/Sidebar'
import PlaceDetailPage from './PlaceDetailPage'
import { readJSON, writeJSON, KEYS, scheduleUserSync } from '../lib/storage'
import { buildGoogleMapsPlaceUrl, openInGoogleMaps } from '../lib/maps'

const EVENT_CATS = [
  { key: 'all', label: 'Tümü' },
  { key: 'concert', label: '🎵 Konser' },
  { key: 'festival', label: '🎉 Festival' },
  { key: 'workshop', label: '🎨 Workshop' },
  { key: 'exhibition', label: '🖼️ Sergi' },
  { key: 'performance', label: '🎭 Tiyatro & Gösteri' },
  { key: 'comedy', label: '😄 Stand-up' },
  { key: 'sports', label: '🏃 Spor' },
  { key: 'cinema', label: '🎬 Sinema' },
]

export default function EventsPage({ onNavigate, onQuickRoute }) {
  const [cities, setCities] = useState([])
  const [cityId, setCityId] = useState('all')
  const [category, setCategory] = useState('all')
  const [freeOnly, setFreeOnly] = useState(false)
  const [weekendOnly, setWeekendOnly] = useState(false)
  const [includePast, setIncludePast] = useState(false)
  const [query, setQuery] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const [events, setEvents] = useState([])
  const [meta, setMeta] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedEvent, setSelectedEvent] = useState(null)

  const [favEventIds, setFavEventIds] = useState(() => new Set(readJSON(KEYS.FAV_EVENTS, [])))

  useEffect(() => {
    fetch('/api/places/cities?includeTours=0')
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => setCities(Array.isArray(list) ? list : []))
      .catch(() => {})
  }, [])

  const loadEvents = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (cityId !== 'all') params.set('cityId', cityId)
      if (category !== 'all') params.set('category', category)
      if (freeOnly) params.set('free', '1')
      if (weekendOnly) params.set('weekend', '1')
      if (includePast) params.set('includePast', '1')
      if (query.trim()) params.set('q', query.trim())
      if (fromDate) params.set('from', fromDate)
      if (toDate) params.set('to', toDate)

      const res = await fetch(`/api/events?${params.toString()}`)
      if (!res.ok) throw new Error('Etkinlikler yüklenemedi')
      const data = await res.json()
      setEvents(Array.isArray(data.events) ? data.events : [])
      setMeta(data.meta || null)
    } catch {
      setError('Etkinlik verileri alınamadı.')
    } finally {
      setLoading(false)
    }
  }, [cityId, category, freeOnly, weekendOnly, includePast, query, fromDate, toDate])

  useEffect(() => {
    const t = setTimeout(loadEvents, 180)
    return () => clearTimeout(t)
  }, [loadEvents])

  const toggleFav = (id) => {
    setFavEventIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      writeJSON(KEYS.FAV_EVENTS, [...next])
      scheduleUserSync()
      return next
    })
  }

  const cityNameById = (id) => cities.find((c) => c.id === id)?.name || id

  return (
    <div className="h-full flex bg-[#0a0617] text-white overflow-hidden">
      <Sidebar active="events" onNavigate={onNavigate} eventCount={meta?.activeTotal || 0} />

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* BAŞLIK & FİLTRELER */}
        <div className="flex-shrink-0 px-4 lg:px-6 pt-5 pb-3 border-b border-white/[0.06] space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h1 className="text-[22px] font-bold tracking-tight">Şehir Etkinlikleri & Aktiviteler</h1>
              <p className="text-[12px] text-white/55 mt-0.5">
                {meta
                  ? `${meta.activeTotal} aktif · ${meta.expiredTotal} süresi dolmuş arşiv kaydı`
                  : 'Konser, festival, atölye ve sergi takvimi'}
              </p>
            </div>
            <label className="flex items-center gap-2 text-[11.5px] text-white/70 bg-white/[0.04] border border-white/10 px-3 py-1.5 rounded-xl cursor-pointer">
              <input
                type="checkbox"
                checked={includePast}
                onChange={(e) => setIncludePast(e.target.checked)}
                className="accent-purple-500"
              />
              Geçmiş arşivi göster
            </label>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Etkinlik veya mekan ara..."
              className="flex-1 min-w-[180px] px-3.5 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-[12.5px] text-white placeholder-white/40 outline-none focus:border-purple-400/50"
            />
            <select
              value={cityId}
              onChange={(e) => setCityId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-[12px] text-white outline-none"
            >
              <option value="all" className="bg-[#0b1020]">Tüm Şehirler</option>
              {cities.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#0b1020]">
                  {c.name} {c.activeEventCount > 0 ? `(${c.activeEventCount})` : ''}
                </option>
              ))}
            </select>
            <button
              onClick={() => setWeekendOnly((v) => !v)}
              className={`px-3 py-2 rounded-xl text-[12px] font-semibold border transition ${
                weekendOnly ? 'bg-purple-500/25 border-purple-400/50 text-white' : 'bg-white/[0.05] border-white/10 text-white/70'
              }`}
            >
              Hafta Sonu
            </button>
            <button
              onClick={() => setFreeOnly((v) => !v)}
              className={`px-3 py-2 rounded-xl text-[12px] font-semibold border transition ${
                freeOnly ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200' : 'bg-white/[0.05] border-white/10 text-white/70'
              }`}
            >
              Ücretsiz
            </button>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 text-[11.5px] text-white outline-none"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 text-[11.5px] text-white outline-none"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
            {EVENT_CATS.map((c) => (
              <button
                key={c.key}
                onClick={() => setCategory(c.key)}
                className={`flex-shrink-0 px-3 py-1 rounded-full text-[11.5px] font-semibold border transition ${
                  category === c.key
                    ? 'bg-pink-500/25 border-pink-400/60 text-white'
                    : 'bg-white/[0.04] border-white/10 text-white/65 hover:text-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* LİSTE */}
        <div className="flex-1 overflow-y-auto px-4 lg:px-6 py-4">
          {error && (
            <div className="mb-4 p-3.5 rounded-2xl bg-red-500/10 border border-red-400/30 text-red-200 text-xs flex justify-between items-center">
              <span>{error}</span>
              <button onClick={loadEvents} className="px-3 py-1 rounded-lg bg-red-500/25 text-white font-semibold">Tekrar Dene</button>
            </div>
          )}

          {!loading && events.length === 0 && !includePast && meta?.expiredTotal > 0 && (
            <div className="p-6 rounded-2xl bg-amber-500/10 border border-amber-400/25 text-center space-y-2.5 max-w-lg mx-auto my-8">
              <div className="text-3xl">🗓️</div>
              <h3 className="text-[15px] font-bold text-white">Aktif güncel etkinlik kaydı bulunmuyor</h3>
              <p className="text-[12px] text-white/70 leading-relaxed">
                Katalogdaki {meta.expiredTotal} etkinliğin tarihi geçtiği için aktif listeden otomatik çıkarıldı.
                Yönetim panelinden yeni güncel etkinlikler ekleyebilir veya geçmiş arşivi inceleyebilirsin.
              </p>
              <div className="flex justify-center gap-2 pt-1">
                <button
                  onClick={() => setIncludePast(true)}
                  className="px-4 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold text-white hover:bg-white/15"
                >
                  Geçmiş Arşivi İncele ({meta.expiredTotal})
                </button>
                <button
                  onClick={() => onNavigate?.('admin')}
                  className="px-4 py-2 rounded-xl bg-purple-500 text-xs font-semibold text-white"
                >
                  Yönetim Panelinden Ekle
                </button>
              </div>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton h-[230px] rounded-2xl" />)}
            </div>
          ) : events.length === 0 ? (
            <div className="py-16 text-center text-white/55 text-sm">
              Seçili filtrelere uygun etkinlik bulunamadı.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {events.map((ev) => {
                const isFav = favEventIds.has(ev.id)
                const startDate = new Date(ev.startsAt)
                return (
                  <div
                    key={ev.id}
                    onClick={() => setSelectedEvent({ ...ev, cityName: cityNameById(ev.cityId) })}
                    className="group rounded-2xl overflow-hidden border border-white/10 bg-white/[0.04] hover:border-purple-400/45 transition cursor-pointer flex flex-col"
                  >
                    <div className="relative h-40 bg-white/[0.05] overflow-hidden">
                      {ev.image && (
                        <img
                          src={ev.image}
                          alt={ev.name}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                          onError={(e) => { e.target.style.display = 'none' }}
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-600/90 text-white">
                          {startDate.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })} · {String(startDate.getHours()).padStart(2, '0')}:{String(startDate.getMinutes()).padStart(2, '0')}
                        </span>
                        {ev.isExpired && (
                          <span className="px-2 py-0.5 rounded-md text-[9.5px] font-bold bg-red-500/80 text-white">
                            Süresi Doldu
                          </span>
                        )}
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleFav(ev.id) }}
                        className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md border transition ${
                          isFav ? 'bg-pink-500/45 border-pink-300 text-white' : 'bg-black/45 border-white/20 text-white/80'
                        }`}
                        aria-label="Katılmak istiyorum"
                      >
                        {isFav ? '♥' : '♡'}
                      </button>
                      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-purple-200">{cityNameById(ev.cityId)}</span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-black/55 text-emerald-300">
                          {ev.price?.isFree ? 'Ücretsiz' : ev.price?.from ? `${ev.price.from} TL` : 'Bilgi yok'}
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col">
                      <h3 className="text-[15px] font-bold text-white leading-snug line-clamp-2">{ev.name}</h3>
                      {ev.venueName && (
                        <p className="text-[11.5px] text-white/60 mt-1 truncate">📍 {ev.venueName}</p>
                      )}
                      <div className="flex items-center justify-between gap-2 mt-auto pt-3 border-t border-white/[0.06]">
                        <span className={`text-[9.5px] px-2 py-0.5 rounded-full border ${
                          ev.verificationStatus === 'verified'
                            ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                            : 'bg-amber-500/15 border-amber-400/30 text-amber-200'
                        }`}>
                          {ev.verificationStatus === 'verified' ? '✓ Doğrulandı' : 'Kaynak doğrulanmadı'}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            openInGoogleMaps(ev.googleMapsUrl || buildGoogleMapsPlaceUrl(ev.lat, ev.lng, ev.venueName || ev.name))
                          }}
                          className="text-[11px] font-semibold text-purple-300 hover:text-purple-100"
                        >
                          Haritada Gör →
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {selectedEvent && (
        <PlaceDetailPage
          place={selectedEvent}
          cityName={selectedEvent.cityName || ''}
          onBack={() => setSelectedEvent(null)}
          onAddToRoute={(ev) => {
            const matchedCity = cities.find((c) => c.id === ev.cityId) || { id: ev.cityId, name: cityNameById(ev.cityId) }
            onQuickRoute?.(matchedCity, [ev])
          }}
        />
      )}
    </div>
  )
}
