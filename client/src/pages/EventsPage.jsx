import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import { apiFetch, getCategoryMeta } from '../lib/api'
import Sidebar from '../components/Sidebar'

const EVENT_CATEGORIES = [
  { id: 'all',         label: 'Tümü' },
  { id: 'concert',     label: 'Konser' },
  { id: 'festival',    label: 'Festival' },
  { id: 'workshop',    label: 'Workshop' },
  { id: 'exhibition',  label: 'Sergi' },
  { id: 'performance', label: 'Tiyatro & Gösteri' },
  { id: 'comedy',      label: 'Stand-Up' },
  { id: 'sports',      label: 'Spor' },
  { id: 'outdoor',     label: 'Açık Hava' },
  { id: 'cultural',    label: 'Kültürel' },
  { id: 'university',  label: 'Üniversite' },
  { id: 'kids',        label: 'Çocuk' },
  { id: 'cinema',      label: 'Sinema' },
  { id: 'local',       label: 'Yerel' },
]

function fmtDate(iso) {
  if (!iso) return 'Tarih belirtilmedi'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Tarih belirtilmedi'
  return d.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function EventsPage({ onNavigate, onOpenPlace }) {
  const { cities, favEvents, attendingEvents, toggleCollection } = useApp()

  const [tab, setTab] = useState('active') // 'active' | 'archive'
  const [cityId, setCityId] = useState('all')
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [freeOnly, setFreeOnly] = useState(false)
  const [weekendOnly, setWeekendOnly] = useState(false)
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const [events, setEvents] = useState([])
  const [meta, setMeta] = useState({ activeCount: 0, expiredCount: 0 })
  const [systemStatus, setSystemStatus] = useState(null)
  const [loading, setLoading] = useState(true)

  const favSet = useMemo(() => new Set(favEvents.map(String)), [favEvents])
  const attendingSet = useMemo(() => new Set(attendingEvents.map(String)), [attendingEvents])

  useEffect(() => {
    apiFetch('/api/events/meta/status').then(setSystemStatus).catch(() => {})
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const params = new URLSearchParams()
    if (cityId !== 'all') params.set('cityId', cityId)
    if (category !== 'all') params.set('category', category)
    if (query.trim()) params.set('q', query.trim())
    if (freeOnly) params.set('free', '1')
    if (weekendOnly) params.set('weekend', '1')
    if (fromDate) params.set('from', fromDate)
    if (toDate) params.set('to', `${toDate}T23:59:59`)
    if (tab === 'archive') params.set('archiveOnly', '1')

    apiFetch(`/api/events?${params.toString()}`)
      .then(data => {
        if (cancelled) return
        setEvents(Array.isArray(data?.events) ? data.events : [])
        if (data?.meta) setMeta(data.meta)
        setLoading(false)
      })
      .catch(() => {
        if (!cancelled) setLoading(false)
      })

    return () => { cancelled = true }
  }, [tab, cityId, category, query, freeOnly, weekendOnly, fromDate, toDate])

  const citiesSorted = useMemo(
    () => cities.filter(c => !c.isTour).sort((a, b) => a.name.localeCompare(b.name, 'tr')),
    [cities]
  )

  return (
    <div className="h-full flex bg-[#090614] text-white overflow-hidden">
      <Sidebar active="events" onNavigate={onNavigate} />

      <div className="flex-1 min-w-0 overflow-y-auto overscroll-contain">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-12 space-y-6">
          {/* Başlık */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-pink-300">
                ŞEHİR İÇİ AKTİVİTE & ETKİNLİK TAKVİMİ
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">Etkinlikler</h1>
              <p className="text-[13px] text-white/55 mt-1">
                Süresi dolan etkinlikler aktif listeden otomatik çıkarılır. Doğrulanmamış kayıtlar açıkça işaretlenir.
              </p>
            </div>

            {/* Aktif / Arşiv Sekmeleri */}
            <div className="inline-flex p-1 rounded-2xl bg-white/[0.05] border border-white/10 self-start">
              <button
                onClick={() => setTab('active')}
                className={`px-4 py-2 rounded-xl text-[12.5px] font-bold transition ${
                  tab === 'active' ? 'bg-purple-600 text-white' : 'text-white/65 hover:text-white'
                }`}
              >
                Güncel ({meta.activeCount})
              </button>
              <button
                onClick={() => setTab('archive')}
                className={`px-4 py-2 rounded-xl text-[12.5px] font-bold transition ${
                  tab === 'archive' ? 'bg-purple-600 text-white' : 'text-white/65 hover:text-white'
                }`}
              >
                Geçmiş Arşiv ({meta.expiredCount})
              </button>
            </div>
          </div>

          {/* Kaynak Şeffaflık Notu */}
          {systemStatus && (
            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 text-[12px] text-white/65 flex flex-wrap items-center justify-between gap-3">
              <span>📡 {systemStatus.note}</span>
              <button
                onClick={() => onNavigate?.('admin')}
                className="text-purple-300 font-bold hover:text-purple-200 whitespace-nowrap"
              >
                Yönetim Panelinden Etkinlik Ekle →
              </button>
            </div>
          )}

          {/* Filtreler */}
          <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Etkinlik, sanatçı veya mekân ara..."
                className="px-3.5 py-2.5 rounded-xl bg-black/30 border border-white/10 text-[13px] text-white placeholder-white/40 outline-none focus:border-purple-400"
              />
              <select
                value={cityId}
                onChange={(e) => setCityId(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-black/30 border border-white/10 text-[13px] text-white outline-none"
              >
                <option value="all" className="bg-[#120d26]">Tüm Şehirler (81 İl)</option>
                {citiesSorted.map(c => (
                  <option key={c.id} value={c.id} className="bg-[#120d26]">
                    {c.name} ({tab === 'active' ? c.activeEventCount : c.totalEventCount})
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                aria-label="Başlangıç tarihi"
                className="px-3.5 py-2.5 rounded-xl bg-black/30 border border-white/10 text-[13px] text-white outline-none"
              />
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                aria-label="Bitiş tarihi"
                className="px-3.5 py-2.5 rounded-xl bg-black/30 border border-white/10 text-[13px] text-white outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold px-3 py-1.5 rounded-xl bg-white/[0.05] border border-white/10 cursor-pointer">
                <input type="checkbox" checked={freeOnly} onChange={(e) => setFreeOnly(e.target.checked)} className="accent-purple-500" />
                Ücretsiz
              </label>
              <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold px-3 py-1.5 rounded-xl bg-white/[0.05] border border-white/10 cursor-pointer">
                <input type="checkbox" checked={weekendOnly} onChange={(e) => setWeekendOnly(e.target.checked)} className="accent-purple-500" />
                Hafta Sonu
              </label>
              {(cityId !== 'all' || category !== 'all' || query || freeOnly || weekendOnly || fromDate || toDate) && (
                <button
                  onClick={() => { setCityId('all'); setCategory('all'); setQuery(''); setFreeOnly(false); setWeekendOnly(false); setFromDate(''); setToDate('') }}
                  className="text-[12px] font-semibold text-pink-300 px-2"
                >
                  Filtreleri Temizle
                </button>
              )}
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {EVENT_CATEGORIES.map(c => (
                <button
                  key={c.id}
                  onClick={() => setCategory(c.id)}
                  className={`px-3 py-1.5 rounded-full text-[12px] font-semibold border whitespace-nowrap ${
                    category === c.id
                      ? 'bg-purple-500/25 border-purple-400/50 text-purple-100'
                      : 'bg-white/[0.04] border-white/10 text-white/60'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sonuçlar */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1,2,3,4,5,6].map(i => <div key={i} className="h-60 rounded-2xl bg-white/[0.04] animate-pulse" />)}
            </div>
          ) : events.length === 0 ? (
            <div className="rounded-2xl p-8 text-center bg-white/[0.03] border border-white/10 space-y-3">
              <div className="text-4xl">{tab === 'active' ? '🗓️' : '📂'}</div>
              <h3 className="text-[16px] font-bold">
                {tab === 'active' ? 'Güncel aktif etkinlik bulunamadı' : 'Bu filtreyle arşiv etkinliği bulunamadı'}
              </h3>
              <p className="text-[13px] text-white/60 max-w-lg mx-auto">
                {tab === 'active'
                  ? 'Süresi geçmiş etkinlikler aktif listede gösterilmez ve sahte etkinlik üretilmez. Geçmiş kayıtları incelemek için "Geçmiş Arşiv" sekmesine geçebilir veya Yönetim Panelinden doğrulanmış güncel etkinlik ekleyebilirsin.'
                  : 'Farklı bir şehir veya kategori seçerek tekrar deneyebilirsin.'}
              </p>
              {tab === 'active' && meta.expiredCount > 0 && (
                <button
                  onClick={() => setTab('archive')}
                  className="px-5 py-2.5 rounded-xl bg-purple-600 text-white font-bold text-[13px]"
                >
                  Geçmiş Arşivi İncele ({meta.expiredCount})
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {events.map(ev => {
                const cat = getCategoryMeta(ev.category)
                const isFav = favSet.has(String(ev.id))
                const isGoing = attendingSet.has(String(ev.id))
                return (
                  <div
                    key={ev.id}
                    onClick={() => onOpenPlace?.(ev, ev.cityName)}
                    className="rounded-2xl overflow-hidden bg-white/[0.04] border border-white/10 hover:border-purple-400/40 cursor-pointer transition flex flex-col"
                  >
                    <div className="h-40 relative bg-[#15102b]">
                      {ev.image && <img src={ev.image} alt={ev.name} loading="lazy" className="w-full h-full object-cover" />}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/30" />
                      <div className="absolute top-2.5 left-2.5 flex gap-1.5">
                        <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-black/70">
                          {cat.emoji} {cat.label}
                        </span>
                        {ev.isExpired && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/80 text-black">
                            ARŞİV
                          </span>
                        )}
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleCollection('event', ev.id) }}
                        className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center border ${
                          isFav ? 'bg-pink-500 border-pink-300 text-white' : 'bg-black/50 border-white/20 text-white'
                        }`}
                      >
                        {isFav ? '♥' : '♡'}
                      </button>
                      <div className="absolute bottom-2.5 left-3 right-3 text-[11.5px] font-semibold text-amber-200">
                        🗓️ {fmtDate(ev.startsAt)}
                      </div>
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col">
                      <h3 className="text-[15px] font-bold text-white line-clamp-1">{ev.name}</h3>
                      <p className="text-[12px] text-white/60 mt-1 line-clamp-1">
                        📍 {ev.venueName} · {ev.cityName}
                      </p>

                      <div className="mt-auto pt-3 flex items-center justify-between gap-2">
                        <span className="text-[12.5px] font-extrabold text-emerald-300">
                          {ev.price?.isFree ? 'Ücretsiz' : (ev.price?.label || `${ev.price?.from || 0} TL`)}
                        </span>
                        <div className="flex gap-1.5">
                          {ev.googleMapsUrl && (
                            <a
                              href={ev.googleMapsUrl}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="px-2.5 py-1 rounded-lg bg-white/[0.07] text-[11px] font-semibold hover:bg-white/[0.15]"
                            >
                              Harita ↗
                            </a>
                          )}
                          <button
                            onClick={(e) => { e.stopPropagation(); toggleCollection('attending', ev.id) }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                              isGoing ? 'bg-emerald-500 text-slate-950' : 'bg-purple-500/25 text-purple-200 border border-purple-400/35'
                            }`}
                          >
                            {isGoing ? '✓ Katılıyorum' : '+ Katıl'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
