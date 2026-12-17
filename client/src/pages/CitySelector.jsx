import { useState, useEffect, useMemo } from 'react'
import Sidebar from '../components/Sidebar'
import { getFavCities, toggleFavCity } from '../lib/storage'

export default function CitySelector({ onSelect, onNavigate }) {
  const [cities, setCities] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState('all') // 'all' | 'ready' | 'tours' | 'favs'
  const [favorites, setFavorites] = useState(() => new Set(getFavCities()))

  const loadCities = () => {
    setLoading(true)
    setError(false)
    fetch('/api/places/cities')
      .then((res) => { if (!res.ok) throw new Error(); return res.json() })
      .then((data) => { setCities(Array.isArray(data) ? data : []); setLoading(false) })
      .catch(() => { setError(true); setLoading(false) })
  }

  useEffect(() => { loadCities() }, [])

  const stats = useMemo(() => {
    const nonTours = cities.filter(c => !c.isTour)
    const ready = nonTours.filter(c => (c.placeCount || 0) > 0).length
    return { total: nonTours.length, ready, missing: nonTours.length - ready }
  }, [cities])

  const filtered = useMemo(() => {
    let list = [...cities]
    if (scope === 'ready') list = list.filter(c => !c.isTour && (c.placeCount || 0) > 0)
    else if (scope === 'tours') list = list.filter(c => c.isTour)
    else if (scope === 'favs') list = list.filter(c => favorites.has(c.id))

    if (query.trim()) {
      const q = query.trim().toLocaleLowerCase('tr')
      list = list.filter((c) =>
        c.name.toLocaleLowerCase('tr').includes(q) ||
        c.description?.toLocaleLowerCase('tr').includes(q)
      )
    }

    list.sort((a, b) => (b.placeCount || 0) - (a.placeCount || 0) || a.name.localeCompare(b.name, 'tr'))
    return list
  }, [cities, query, scope, favorites])

  const handleToggleFav = (id) => {
    const next = toggleFavCity(id)
    setFavorites(new Set(next))
  }

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center bg-[#0a0617]">
        <div className="w-8 h-8 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="h-full flex flex-col items-center justify-center px-6 text-center bg-[#0a0617]">
        <div className="text-5xl mb-4">⚠️</div>
        <h3 className="text-lg font-bold text-white mb-2">Şehirler yüklenemedi</h3>
        <p className="text-white/55 text-sm mb-6">Sunucuya bağlanılamadı.</p>
        <button onClick={loadCities} className="bg-purple-500 text-white font-semibold px-6 py-2.5 rounded-2xl">
          Tekrar Dene
        </button>
      </div>
    )
  }

  return (
    <div className="h-full flex bg-[#0a0617] text-white overflow-hidden">
      <Sidebar active="cities" onNavigate={onNavigate} />

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <div className="px-5 pt-5 pb-3 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-[20px] font-bold tracking-tight">Türkiye 81 İl Rehberi</h1>
            <p className="text-[11.5px] text-white/55 mt-0.5">
              {stats.ready} şehirde mekan verisi aktif · {stats.missing} il veri havuzuna ekleniyor
            </p>
          </div>
          <button
            onClick={() => onNavigate?.('admin')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 text-xs font-semibold text-purple-200 hover:bg-white/10 transition"
          >
            📊 Kapsama Raporu
          </button>
        </div>

        <div className="px-5 pb-3 space-y-2.5">
          <div className="relative">
            <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/50 pointer-events-none"
              fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <circle cx="11" cy="11" r="8" />
              <path strokeLinecap="round" d="M21 21l-4.35-4.35" />
            </svg>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="81 il veya bölge turu ara..."
              className="w-full pl-11 pr-4 py-2.5 rounded-2xl text-[13px] text-white placeholder:text-white/40 bg-white/[0.05] border border-white/10 outline-none focus:border-purple-400/60"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto scrollbar-none">
            {[
              { id: 'all', label: `Tümü (${cities.length})` },
              { id: 'ready', label: `Veri Hazır (${stats.ready})` },
              { id: 'tours', label: 'Bölge Turları' },
              { id: 'favs', label: `Favoriler (${favorites.size})` },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setScope(tab.id)}
                className={`flex-shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
                  scope === tab.id
                    ? 'bg-purple-500 text-white border-purple-400'
                    : 'bg-white/[0.04] text-white/65 border-white/10 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-6">
          {filtered.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center">
              <div className="text-4xl mb-2">🔍</div>
              <p className="text-white font-semibold">Sonuç bulunamadı</p>
              <p className="text-white/50 text-xs mt-1">Farklı bir şehir adı veya filtre dene</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {filtered.map((city) => (
                <CityCard
                  key={city.id}
                  city={city}
                  onSelect={() => onSelect(city)}
                  isFav={favorites.has(city.id)}
                  onToggleFav={() => handleToggleFav(city.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function CityCard({ city, onSelect, isFav, onToggleFav }) {
  const hasPlaces = (city.placeCount || 0) > 0
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect() } }}
      className="neon-card group relative rounded-2xl overflow-hidden cursor-pointer border border-white/10 bg-white/[0.04] text-left"
      style={{ aspectRatio: '4 / 5' }}
    >
      {city.image && (
        <img
          src={city.image}
          alt={city.name}
          className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
          draggable={false}
          onError={(e) => { e.target.style.display = 'none' }}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/15 pointer-events-none" />

      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onToggleFav() }}
        aria-label="Favori"
        className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center bg-black/45 backdrop-blur-md border border-white/20 hover:scale-110 active:scale-95 transition z-10"
      >
        <svg className="w-[14px] h-[14px]" fill={isFav ? '#EF4444' : 'none'} stroke={isFav ? '#EF4444' : 'white'} strokeWidth={2.2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 016.364 0L12 7.636l1.318-1.318a4.5 4.5 0 116.364 6.364L12 20.364l-7.682-7.682a4.5 4.5 0 010-6.364z" />
        </svg>
      </button>

      {city.isTour ? (
        <span className="absolute top-2.5 left-2.5 text-[10px] font-bold px-2 py-0.5 rounded-full text-white bg-purple-600/85 border border-white/20">
          {city.emoji} TUR
        </span>
      ) : !hasPlaces && (
        <span className="absolute top-2.5 left-2.5 text-[9.5px] font-semibold px-2 py-0.5 rounded-full text-amber-200 bg-black/60 border border-amber-400/30">
          Veri Ekleniyor
        </span>
      )}

      <div className="absolute bottom-0 left-0 right-0 p-3.5">
        <h3 className="text-white font-bold leading-tight text-[17px]">{city.name}</h3>
        {city.description && (
          <p className="text-white/65 text-[11px] mt-0.5 line-clamp-1">{city.description}</p>
        )}
        <div className="flex items-center gap-2 mt-2 text-[11px] font-semibold">
          <span className={hasPlaces ? 'text-purple-200' : 'text-white/45'}>
            📍 {city.placeCount ?? 0} Yer
          </span>
          {(city.totalEventCount || 0) > 0 && (
            <span className="text-pink-300">🎟️ {city.totalEventCount}</span>
          )}
        </div>
      </div>
    </div>
  )
}
