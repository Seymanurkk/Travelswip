import { useEffect, useState } from 'react'
import Sidebar from '../components/Sidebar'
import PlaceDetailPage from './PlaceDetailPage'
import { readJSON, writeJSON, KEYS, toggleFavoritePlace, scheduleUserSync } from '../lib/storage'

export default function FavoritesPage({ onNavigate, onCitySelect, onQuickRoute }) {
  const [tab, setTab] = useState('places') // places | cities | events
  const [favPlaces, setFavPlaces] = useState(() => readJSON(KEYS.FAV_PLACES, []))
  const [favCityIds, setFavCityIds] = useState(() => readJSON(KEYS.FAV_CITIES, []))
  const [favEventIds, setFavEventIds] = useState(() => readJSON(KEYS.FAV_EVENTS, []))

  const [allCities, setAllCities] = useState([])
  const [allEvents, setAllEvents] = useState([])
  const [detailPlace, setDetailPlace] = useState(null)

  useEffect(() => {
    Promise.all([
      fetch('/api/places/cities?includeTours=0').then((r) => (r.ok ? r.json() : [])),
      fetch('/api/events?includePast=1').then((r) => (r.ok ? r.json() : { events: [] })),
    ])
      .then(([cList, evData]) => {
        setAllCities(Array.isArray(cList) ? cList : [])
        setAllEvents(Array.isArray(evData?.events) ? evData.events : [])
      })
      .catch(() => {})
  }, [])

  const favCities = allCities.filter((c) => favCityIds.includes(c.id))
  const favEvents = allEvents.filter((e) => favEventIds.includes(e.id))

  const removeFavPlace = (place) => {
    setFavPlaces(toggleFavoritePlace(place))
  }

  const removeFavCity = (id) => {
    const next = favCityIds.filter((x) => x !== id)
    setFavCityIds(next)
    writeJSON(KEYS.FAV_CITIES, next)
    scheduleUserSync()
  }

  const removeFavEvent = (id) => {
    const next = favEventIds.filter((x) => x !== id)
    setFavEventIds(next)
    writeJSON(KEYS.FAV_EVENTS, next)
    scheduleUserSync()
  }

  return (
    <div className="h-full flex bg-[#0a0617] text-white overflow-hidden">
      <Sidebar active="favorites" onNavigate={onNavigate} />

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <header className="flex-shrink-0 px-4 lg:px-6 pt-5 pb-3 border-b border-white/[0.06] space-y-3">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight">Favorilerim</h1>
            <p className="text-[12px] text-white/55 mt-0.5">
              Beğendiğin yerler, şehirler ve katılmak istediğin etkinlikler
            </p>
          </div>

          <div className="flex gap-2">
            {[
              { key: 'places', label: `Yerler (${favPlaces.length})` },
              { key: 'cities', label: `Şehirler (${favCities.length})` },
              { key: 'events', label: `Etkinlikler (${favEvents.length})` },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`px-3.5 py-1.5 rounded-xl text-[12px] font-semibold transition ${
                  tab === t.key
                    ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white'
                    : 'bg-white/[0.05] text-white/65 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 lg:px-6 py-5">
          {tab === 'places' && (
            favPlaces.length === 0 ? (
              <EmptyBox emoji="📍" title="Henüz favori yerin yok" desc="Keşfederken beğendiğin mekanları kalp veya yer imi ile buraya kaydedebilirsin." onAction={() => onNavigate?.('discover')} actionLabel="Keşfetmeye Başla" />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {favPlaces.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => setDetailPlace(p)}
                    className="rounded-2xl overflow-hidden border border-white/10 bg-white/[0.04] hover:border-purple-400/45 transition cursor-pointer flex gap-3 p-2.5"
                  >
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-white/[0.06] flex-shrink-0">
                      {p.image && <img src={p.image} alt={p.name} className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none' }} />}
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col">
                      <p className="text-[10px] text-purple-300 font-semibold uppercase truncate">{p.cityName || p.cityId}</p>
                      <h3 className="text-[14px] font-bold text-white truncate">{p.name}</h3>
                      <div className="flex items-center gap-2 mt-auto pt-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            const c = allCities.find((x) => x.id === p.cityId) || { id: p.cityId, name: p.cityName || p.cityId }
                            onQuickRoute?.(c, [p])
                          }}
                          className="px-2.5 py-1 rounded-lg bg-purple-500/20 text-purple-200 text-[11px] font-semibold"
                        >
                          Rotaya Ekle
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); removeFavPlace(p) }}
                          className="ml-auto text-[11px] text-pink-300 hover:text-red-300"
                        >
                          Kaldır
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {tab === 'cities' && (
            favCities.length === 0 ? (
              <EmptyBox emoji="🏙️" title="Henüz favori şehrin yok" desc="81 il arasından gitmek istediğin şehirleri favorilerine ekleyebilirsin." onAction={() => onNavigate?.('fab')} actionLabel="Şehirleri Gör" />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {favCities.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => onCitySelect?.(c)}
                    className="rounded-2xl overflow-hidden border border-white/10 bg-white/[0.04] hover:border-purple-400/45 transition cursor-pointer"
                  >
                    <div className="relative h-28 bg-white/[0.06]">
                      {c.image && <img src={c.image} alt={c.name} className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none' }} />}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                      <button
                        onClick={(e) => { e.stopPropagation(); removeFavCity(c.id) }}
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-pink-500/45 text-white text-xs flex items-center justify-center"
                      >
                        ♥
                      </button>
                      <p className="absolute bottom-2 left-3 text-[15px] font-bold text-white">{c.name}</p>
                    </div>
                    <div className="p-2.5 text-[11px] text-white/60 flex justify-between">
                      <span>{c.region}</span>
                      <span className="text-purple-300 font-semibold">{c.placeCount} yer</span>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {tab === 'events' && (
            favEvents.length === 0 ? (
              <EmptyBox emoji="🎟️" title="Favori etkinliğin yok" desc="Katılmak istediğin konser, festival ve atölyeleri kalp ikonuyla kaydedebilirsin." onAction={() => onNavigate?.('events')} actionLabel="Etkinliklere Göz At" />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {favEvents.map((ev) => (
                  <div
                    key={ev.id}
                    onClick={() => setDetailPlace(ev)}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 flex gap-3 cursor-pointer"
                  >
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-white/[0.06] flex-shrink-0">
                      {ev.image && <img src={ev.image} alt={ev.name} className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none' }} />}
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col">
                      <h3 className="text-[13.5px] font-bold text-white line-clamp-2">{ev.name}</h3>
                      <p className="text-[11px] text-white/55 truncate mt-0.5">{ev.venueName}</p>
                      <div className="flex items-center justify-between mt-auto pt-1.5 text-[10.5px]">
                        <span className="text-purple-300">{new Date(ev.startsAt).toLocaleDateString('tr-TR')}</span>
                        <button
                          onClick={(e) => { e.stopPropagation(); removeFavEvent(ev.id) }}
                          className="text-pink-300 hover:text-red-300"
                        >
                          Kaldır
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </main>
      </div>

      {detailPlace && (
        <PlaceDetailPage
          place={detailPlace}
          cityName={detailPlace.cityName || ''}
          onBack={() => setDetailPlace(null)}
          onAddToRoute={(p) => {
            const c = allCities.find((x) => x.id === p.cityId) || { id: p.cityId, name: p.cityName || p.cityId }
            onQuickRoute?.(c, [p])
          }}
        />
      )}
    </div>
  )
}

function EmptyBox({ emoji, title, desc, onAction, actionLabel }) {
  return (
    <div className="p-10 rounded-2xl border border-white/10 bg-white/[0.03] text-center space-y-2 max-w-md mx-auto my-6">
      <div className="text-3xl">{emoji}</div>
      <h3 className="text-[15px] font-bold text-white">{title}</h3>
      <p className="text-[12px] text-white/55">{desc}</p>
      <button onClick={onAction} className="mt-2 px-4 py-2 rounded-xl bg-purple-500/25 border border-purple-400/40 text-purple-200 text-xs font-semibold">
        {actionLabel}
      </button>
    </div>
  )
}
