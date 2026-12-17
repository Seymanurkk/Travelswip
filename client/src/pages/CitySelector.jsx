import { useState, useEffect, useMemo } from 'react'

export default function CitySelector({ onSelect }) {
  const [cities, setCities] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [query, setQuery] = useState('')
  const [favorites, setFavorites] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem('tswipe.favCities') || '[]')) }
    catch { return new Set() }
  })

  const loadCities = () => {
    setLoading(true)
    setError(false)
    fetch('/api/places/cities')
      .then((res) => { if (!res.ok) throw new Error(); return res.json() })
      .then((data) => { setCities(data); setLoading(false) })
      .catch(() => { setError(true); setLoading(false) })
  }

  useEffect(() => { loadCities() }, [])

  const filtered = useMemo(() => {
    if (!query.trim()) return cities
    const q = query.trim().toLocaleLowerCase('tr')
    return cities.filter((c) =>
      c.name.toLocaleLowerCase('tr').includes(q) ||
      c.description?.toLocaleLowerCase('tr').includes(q)
    )
  }, [cities, query])

  const toggleFav = (id) => {
    setFavorites((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      try { localStorage.setItem('tswipe.favCities', JSON.stringify([...next])) } catch {}
      return next
    })
  }

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center bg-luxury bg-noise">
        <div className="w-8 h-8 border-2 border-primary-light border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="h-full flex flex-col items-center justify-center px-6 text-center bg-luxury bg-noise">
        <div className="text-5xl mb-4">⚠️</div>
        <h3 className="t-title text-white mb-2">Şehirler yüklenemedi</h3>
        <p className="text-light-muted t-body mb-6 max-w-[280px]">İnternet bağlantını kontrol et.</p>
        <button onClick={loadCities}
          className="bg-primary text-white font-semibold px-6 py-2.5 rounded-2xl shadow-floating tap-bounce">
          Tekrar Dene
        </button>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col bg-luxury bg-noise overflow-hidden">
      {/* Header — brand + bell */}
      <div className="flex items-center justify-between px-5 pt-5 pb-3 z-20">
        <div className="text-[18px] font-bold tracking-tight">
          <span className="text-white">Travel</span>
          <span className="text-primary-light">Swipe</span>
        </div>
        <button aria-label="Bildirimler"
          className="relative p-2 rounded-xl text-white hover:bg-white/[0.06] tap-bounce">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-secondary"
            style={{ boxShadow: '0 0 8px rgba(231,76,60,0.7)' }} />
        </button>
      </div>

      {/* Search bar */}
      <div className="px-5 pb-3 z-10">
        <div className="relative">
          <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-light-muted/70 pointer-events-none"
            fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <circle cx="11" cy="11" r="8" />
            <path strokeLinecap="round" d="M21 21l-4.35-4.35" />
          </svg>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Şehir, yer veya kategori ara..."
            className="w-full pl-11 pr-4 py-3 rounded-2xl text-[13px] text-white placeholder:text-light-muted/60 outline-none transition-colors focus:border-primary-light/50"
            style={{
              background: 'rgba(15, 23, 42, 0.55)',
              backdropFilter: 'blur(14px) saturate(140%)',
              WebkitBackdropFilter: 'blur(14px) saturate(140%)',
              border: '1px solid rgba(255, 255, 255, 0.06)',
            }}
          />
        </div>
      </div>

      {/* Section header */}
      <div className="px-5 pb-3 flex items-center gap-3 z-10">
        <div className="w-8 h-8 rounded-full flex items-center justify-center"
          style={{
            background: 'linear-gradient(180deg, rgba(79,140,255,0.25) 0%, rgba(37,99,235,0.15) 100%)',
            border: '1px solid rgba(79,140,255,0.30)',
          }}>
          <svg className="w-4 h-4 text-primary-light" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 21V11M9 21V8M15 21V4M21 21V14" />
          </svg>
        </div>
        <div>
          <h2 className="text-white font-bold leading-tight" style={{ fontSize: '17px' }}>
            {query ? 'Arama Sonuçları' : 'Popüler Şehirler'}
          </h2>
          <p className="text-light-muted text-[11px] leading-tight mt-0.5">
            {query
              ? `${filtered.length} sonuç bulundu`
              : 'Keşfetmeye başlamak için bir şehir seç'}
          </p>
        </div>
      </div>

      {/* City grid */}
      <div className="flex-1 overflow-y-auto px-4 pb-3 z-10">
        {filtered.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center pt-16">
            <div className="text-4xl mb-3">🔍</div>
            <p className="text-white t-title mb-1">Sonuç bulunamadı</p>
            <p className="text-light-muted t-body">Farklı bir kelimeyle dene</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filtered.map((city, i) => (
              <CityCard
                key={city.id}
                city={city}
                onSelect={() => onSelect(city)}
                isFav={favorites.has(city.id)}
                onToggleFav={() => toggleFav(city.id)}
                delay={i * 0.04}
              />
            ))}
          </div>
        )}
      </div>

      {/* Bottom nav */}
      <BottomNav active="explore" />
    </div>
  )
}

function CityCard({ city, onSelect, isFav, onToggleFav, delay }) {
  return (
    <button
      onClick={onSelect}
      className="neon-card group relative rounded-2xl overflow-hidden animate-fade-in-up"
      style={{
        aspectRatio: '4 / 5',
        animationDelay: `${delay}s`,
        animationFillMode: 'both',
      }}
    >
      <img src={city.image} alt={city.name}
        className="absolute inset-0 w-full h-full object-cover" loading="lazy" draggable={false} />

      {/* Cinematic gradient */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />

      {/* Heart fav top right */}
      <button
        onClick={(e) => { e.stopPropagation(); onToggleFav() }}
        aria-label="Favori"
        className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform"
        style={{
          background: 'rgba(255,255,255,0.18)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          border: '1px solid rgba(255,255,255,0.30)',
        }}
      >
        <svg className="w-[14px] h-[14px]"
          fill={isFav ? '#EF4444' : 'none'}
          stroke={isFav ? '#EF4444' : 'white'}
          strokeWidth={2.2}
          viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round"
            d="M4.318 6.318a4.5 4.5 0 016.364 0L12 7.636l1.318-1.318a4.5 4.5 0 116.364 6.364L12 20.364l-7.682-7.682a4.5 4.5 0 010-6.364z" />
        </svg>
      </button>

      {/* Tour badge */}
      {city.isTour && (
        <span className="absolute top-2.5 left-2.5 text-[10px] font-bold px-2 py-1 rounded-full text-white"
          style={{
            background: 'rgba(139, 92, 246, 0.85)',
            border: '1px solid rgba(255,255,255,0.20)',
            letterSpacing: '0.05em',
          }}>
          {city.emoji} TUR
        </span>
      )}

      {/* Bottom info */}
      <div className="absolute bottom-0 left-0 right-0 p-4">
        <h3 className="text-white font-bold leading-tight tracking-tight"
          style={{ fontSize: '20px', textShadow: '0 2px 16px rgba(0,0,0,0.5)' }}>
          {city.name}
        </h3>
        {city.description && (
          <p className="text-white/65 text-[11.5px] mt-1 line-clamp-1 leading-snug">
            {city.description}
          </p>
        )}
        <div className="flex items-center gap-1 mt-2 text-white/75">
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <span className="text-[11px] font-semibold tabular-nums">
            {city.placeCount ?? 0} Yer
          </span>
        </div>
      </div>
    </button>
  )
}

function BottomNav({ active }) {
  const items = [
    { id: 'explore', label: 'Keşfet', icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <circle cx="12" cy="12" r="10" />
        <polygon points="16,8 14,14 8,16 10,10" fill="currentColor" />
      </svg>
    )},
    { id: 'liked', label: 'Beğenilenler', icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 016.364 0L12 7.636l1.318-1.318a4.5 4.5 0 116.364 6.364L12 20.364l-7.682-7.682a4.5 4.5 0 010-6.364z" />
      </svg>
    )},
    { id: 'routes', label: 'Rotalarım', icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    )},
    { id: 'profile', label: 'Profil', icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    )},
  ]
  return (
    <div className="flex justify-around items-center pt-3 pb-5 px-2 border-t border-white/[0.05] bg-dark-card/40 backdrop-blur-xl z-20">
      {items.map((it) => (
        <button key={it.id} className="relative flex flex-col items-center gap-1 py-1 px-3 tap-bounce">
          <div className={active === it.id ? 'text-primary-light' : 'text-light-muted/70'}>{it.icon}</div>
          <span className={`text-[10px] font-semibold ${active === it.id ? 'text-primary-light' : 'text-light-muted/70'}`}>
            {it.label}
          </span>
          {active === it.id && (
            <span className="absolute -bottom-0.5 w-1 h-1 rounded-full bg-primary-light"
              style={{ boxShadow: '0 0 8px rgba(79, 140, 255, 0.8)' }} />
          )}
        </button>
      ))}
    </div>
  )
}
