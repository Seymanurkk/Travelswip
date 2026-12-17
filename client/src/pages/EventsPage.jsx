import { useEffect, useMemo, useState } from 'react'
import Sidebar from '../components/Sidebar'
import PlaceDetailPage from './PlaceDetailPage'
import { getFavEventIds, toggleFavEvent } from '../lib/storage'
import { buildPlaceMapsUrl, openInGoogleMaps } from '../lib/maps'

const EVENT_CATEGORIES = [
  { key: 'all',         label: 'Tümü',     emoji: '✨' },
  { key: 'concert',     label: 'Konser',   emoji: '🎤' },
  { key: 'festival',    label: 'Festival', emoji: '🎉' },
  { key: 'workshop',    label: 'Workshop', emoji: '🎨' },
  { key: 'exhibition',  label: 'Sergi',    emoji: '🖼️' },
  { key: 'performance', label: 'Tiyatro',  emoji: '🎭' },
  { key: 'comedy',      label: 'Stand-up', emoji: '😄' },
  { key: 'sports',      label: 'Spor',     emoji: '🏃' },
  { key: 'cinema',      label: 'Sinema',   emoji: '🎬' },
]

export default function EventsPage({ onNavigate }) {
  const [cities, setCities] = useState([])
  const [events, setEvents] = useState([])
  const [archivedCount, setArchivedCount] = useState(0)
  const [loading, setLoading] = useState(true)

  const [cityId, setCityId] = useState('')
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [freeOnly, setFreeOnly] = useState(false)
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [includePast, setIncludePast] = useState(false)

  const [favEventIds, setFavEventIds] = useState(() => new Set(getFavEventIds()))
  const [detailEvent, setDetailEvent] = useState(null)

  useEffect(() => {
    fetch('/api/places/cities')
      .then(r => r.ok ? r.json() : [])
      .then(list => setCities((Array.isArray(list) ? list : []).filter(c => !c.isTour)))
      .catch(() => {})
  }, [])

  useEffect(() => {
    const ctrl = new AbortController()
    setLoading(true)
    const params = new URLSearchParams()
    if (category !== 'all') params.set('category', category)
    if (freeOnly) params.set('free', '1')
    if (fromDate) params.set('from', `${fromDate}T00:00:00`)
    if (toDate) params.set('to', `${toDate}T23:59:59`)
    if (query.trim()) params.set('q', query.trim())
    if (includePast) params.set('includePast', '1')

    const endpoint = cityId ? `/api/events/${cityId}?${params.toString()}` : `/api/events?${params.toString()}`
    fetch(endpoint, { signal: ctrl.signal })
      .then(r => r.ok ? r.json() : { events: [], archivedCount: 0 })
      .then(data => {
        setEvents(Array.isArray(data?.events) ? data.events : [])
        setArchivedCount(data?.archivedCount || 0)
        setLoading(false)
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setLoading(false)
      })

    return () => ctrl.abort()
  }, [cityId, category, freeOnly, fromDate, toDate, query, includePast])

  const handleToggleFav = (id) => {
    setFavEventIds(new Set(toggleFavEvent(id)))
  }

  const sortedCities = useMemo(
    () => [...cities].sort((a, b) => (b.totalEventCount || 0) - (a.totalEventCount || 0) || a.name.localeCompare(b.name, 'tr')),
    [cities]
  )

  return (
    <div className="h-full flex bg-[#0a0617] text-white overflow-hidden">
      <Sidebar active="events" onNavigate={onNavigate} eventCount={events.length} />

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Header & Filters */}
        <div className="flex-shrink-0 px-4 lg:px-6 pt-5 pb-3 border-b border-white/[0.06] space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h1 className="text-xl font-bold tracking-tight">Şehir İçi Etkinlikler</h1>
              <p className="text-xs text-white/55 mt-0.5">
                {includePast
                  ? `Aktif + geçmiş arşiv etkinlikleri listeleniyor (${events.length})`
                  : `${events.length} aktif yaklaşan etkinlik · Geçmiş etkinlikler otomatik gizlenir`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {archivedCount > 0 && (
                <button
                  onClick={() => setIncludePast(v => !v)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                    includePast
                      ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                      : 'bg-white/[0.05] border-white/10 text-white/70 hover:text-white'
                  }`}
                >
                  {includePast ? 'Arşiv Açık' : `Geçmiş Arşiv (${archivedCount})`}
                </button>
              )}
              <button
                onClick={() => onNavigate?.('admin')}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-purple-500/20 border border-purple-400/35 text-purple-200 hover:bg-purple-500/30 transition"
              >
                + Etkinlik Ekle
              </button>
            </div>
          </div>

          {/* Search + City + Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Etkinlik, sanatçı veya mekan ara..."
              className="lg:col-span-2 px-3.5 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white placeholder-white/40 outline-none focus:border-purple-400"
            />
            <select
              value={cityId}
              onChange={(e) => setCityId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#131026] border border-white/10 text-xs text-white outline-none"
            >
              <option value="">Tüm Şehirler</option>
              {sortedCities.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.totalEventCount > 0 ? `(${c.totalEventCount})` : ''}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="Başlangıç tarihi"
              className="px-3 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white outline-none"
            />
            <div className="flex gap-2">
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                aria-label="Bitiş tarihi"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white outline-none"
              />
              <button
                onClick={() => setFreeOnly(v => !v)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition flex-shrink-0 ${
                  freeOnly ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200' : 'bg-white/[0.05] border-white/10 text-white/70'
                }`}
              >
                Ücretsiz
              </button>
            </div>
          </div>

          {/* Categories */}
          <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
            {EVENT_CATEGORIES.map(c => (
              <button
                key={c.key}
                onClick={() => setCategory(c.key)}
                className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                  category === c.key
                    ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white border-transparent'
                    : 'bg-white/[0.04] text-white/70 border-white/10 hover:text-white'
                }`}
              >
                {c.emoji} {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Event List */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 lg:px-6 py-5">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="h-56 rounded-2xl bg-white/[0.04] animate-pulse" />)}
            </div>
          ) : events.length === 0 ? (
            <div className="max-w-lg mx-auto my-12 rounded-3xl p-6 bg-white/[0.03] border border-white/10 text-center">
              <div className="text-4xl mb-3">🎟️</div>
              <h2 className="text-base font-bold text-white">Aktif etkinlik bulunamadı</h2>
              <p className="text-xs text-white/60 mt-2 leading-relaxed">
                Süresi dolan etkinlikler aktif listeden otomatik çıkarılır.
                {archivedCount > 0 && ` Sistemde ${archivedCount} geçmiş etkinlik arşiv kaydı bulunuyor.`}
              </p>
              <div className="flex justify-center gap-2.5 mt-4 flex-wrap">
                {archivedCount > 0 && !includePast && (
                  <button
                    onClick={() => setIncludePast(true)}
                    className="px-4 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold text-white"
                  >
                    Arşivdeki Etkinlikleri İncele
                  </button>
                )}
                <button
                  onClick={() => onNavigate?.('admin')}
                  className="px-4 py-2 rounded-xl bg-purple-500 text-xs font-semibold text-white"
                >
                  + Güncel Etkinlik Ekle
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {events.map(ev => {
                const isFav = favEventIds.has(ev.id)
                const startDate = new Date(ev.startsAt)
                const dateStr = startDate.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' })
                const timeStr = startDate.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
                return (
                  <div
                    key={ev.id}
                    className="rounded-2xl overflow-hidden bg-white/[0.04] border border-white/10 hover:border-purple-400/40 transition flex flex-col"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setDetailEvent(ev)}
                      onKeyDown={(e) => { if (e.key === 'Enter') setDetailEvent(ev) }}
                      className="relative h-40 bg-white/[0.05] cursor-pointer"
                    >
                      {ev.image && (
                        <img
                          src={ev.image}
                          alt={ev.name}
                          loading="lazy"
                          className="w-full h-full object-cover"
                          onError={(e) => { e.target.style.display = 'none' }}
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                      <div className="absolute top-2.5 left-2.5 flex gap-1.5">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-600/85 text-white">
                          {ev.cityName}
                        </span>
                        {ev.isPast && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/80 text-black">
                            Süresi Doldu
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleToggleFav(ev.id) }}
                        aria-label="Katılmak istiyorum"
                        className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/55 backdrop-blur-md flex items-center justify-center text-xs"
                      >
                        {isFav ? '❤️' : '🤍'}
                      </button>
                      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px]">
                        <span className="font-bold text-white">📅 {dateStr} · {timeStr}</span>
                        <span className="px-2 py-0.5 rounded-full bg-black/65 text-emerald-300 font-bold">
                          {ev.price?.isFree ? 'Ücretsiz' : `${ev.price?.from} TL`}
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col">
                      <h3
                        onClick={() => setDetailEvent(ev)}
                        className="font-bold text-[14.5px] text-white cursor-pointer hover:text-purple-200 line-clamp-1"
                      >
                        {ev.name}
                      </h3>
                      <p className="text-[11px] text-white/55 mt-0.5 truncate">📍 {ev.venueName || ev.venueAddress}</p>
                      <p className="text-[11px] text-white/60 mt-1.5 line-clamp-2 flex-1">{ev.description}</p>

                      <div className="flex items-center justify-between text-[10px] text-white/45 mt-2.5 pt-2 border-t border-white/[0.06]">
                        <span>
                          {ev.verificationStatus === 'verified' ? `✓ ${ev.source}` : '⏳ Kaynak doğrulanmadı'}
                        </span>
                        <button
                          onClick={() => openInGoogleMaps(buildPlaceMapsUrl(ev))}
                          className="text-purple-300 font-semibold hover:underline"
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

      {detailEvent && (
        <PlaceDetailPage
          place={detailEvent}
          cityName={detailEvent.cityName}
          onBack={() => setDetailEvent(null)}
        />
      )}
    </div>
  )
}
