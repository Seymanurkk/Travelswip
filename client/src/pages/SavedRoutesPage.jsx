import { useMemo, useState } from 'react'
import Sidebar from '../components/Sidebar'
import PlaceDetailPage from './PlaceDetailPage'
import {
  getSavedRoutes,
  deleteSavedRoute,
  toggleRouteCompleted,
  getSavedPlaces,
  toggleSavedPlace,
} from '../lib/storage'
import { openInGoogleMaps } from '../lib/maps'

export default function SavedRoutesPage({ onNavigate, onOpenSavedRoute, onBuildRouteFromPool }) {
  const [routes, setRoutes] = useState(getSavedRoutes)
  const [pool, setPool] = useState(getSavedPlaces)
  const [tab, setTab] = useState('routes') // 'routes' | 'pool'
  const [detailPlace, setDetailPlace] = useState(null)

  const handleDelete = (id) => {
    setRoutes(deleteSavedRoute(id))
  }

  const handleToggleCompleted = (id) => {
    setRoutes(toggleRouteCompleted(id))
  }

  const handleRemoveFromPool = (place) => {
    setPool(toggleSavedPlace(place))
  }

  // Group pool places by city so user can generate a route per city in 1 click
  const poolByCity = useMemo(() => {
    const map = new Map()
    for (const p of pool) {
      const key = p.cityId || 'other'
      if (!map.has(key)) {
        map.set(key, { cityId: key, cityName: p.cityName || key, places: [] })
      }
      map.get(key).places.push(p)
    }
    return [...map.values()]
  }, [pool])

  return (
    <div className="h-full flex bg-[#0a0617] text-white overflow-hidden">
      <Sidebar active="routes" onNavigate={onNavigate} />

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <div className="flex-shrink-0 px-5 pt-5 pb-3 border-b border-white/[0.06] flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Rotalarım & Gezi Havuzu</h1>
            <p className="text-xs text-white/55 mt-0.5">
              {routes.length} kayıtlı rota · {pool.length} beğenilen mekan
            </p>
          </div>
          <div className="flex bg-white/[0.05] border border-white/10 rounded-xl p-1">
            <button
              onClick={() => setTab('routes')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                tab === 'routes' ? 'bg-purple-500 text-white' : 'text-white/65 hover:text-white'
              }`}
            >
              🗺️ Rotalarım ({routes.length})
            </button>
            <button
              onClick={() => setTab('pool')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                tab === 'pool' ? 'bg-purple-500 text-white' : 'text-white/65 hover:text-white'
              }`}
            >
              ❤️ Gezi Havuzu ({pool.length})
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5">
          {tab === 'routes' ? (
            routes.length === 0 ? (
              <div className="max-w-md mx-auto my-12 rounded-3xl p-6 bg-white/[0.03] border border-white/10 text-center">
                <div className="text-4xl mb-3">🗺️</div>
                <h2 className="text-base font-bold">Henüz kayıtlı rotan yok</h2>
                <p className="text-xs text-white/55 mt-2 leading-relaxed">
                  Bir şehir seçip yerleri kaydırdıktan sonra rota ekranındaki <b>"Kaydet"</b> butonuyla planını buraya ekleyebilirsin.
                </p>
                <button
                  onClick={() => onNavigate?.('cities')}
                  className="mt-4 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-purple-500 to-pink-500 text-xs font-semibold text-white"
                >
                  Şehir Seç ve Rota Oluştur →
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {routes.map(r => (
                  <div
                    key={r.id}
                    className="rounded-2xl overflow-hidden bg-white/[0.04] border border-white/10 hover:border-purple-400/40 transition flex flex-col"
                  >
                    <div className="relative h-36 bg-white/[0.05]">
                      {r.cityImage && (
                        <img
                          src={r.cityImage}
                          alt={r.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                          onError={(e) => { e.target.style.display = 'none' }}
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
                      <div className="absolute top-3 left-3 flex gap-1.5">
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-purple-600/85 text-white">
                          {r.cityName}
                        </span>
                        {r.completed && (
                          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/85 text-white">
                            ✓ Tamamlandı
                          </span>
                        )}
                      </div>
                      <div className="absolute bottom-3 left-3 right-3">
                        <h3 className="font-bold text-base leading-tight">{r.title}</h3>
                        <p className="text-[11px] text-white/75 mt-0.5">
                          {r.totalDays || 1} gün · {r.totalPlaces || 0} durak · {r.totalDistance || 0} km
                        </p>
                      </div>
                    </div>

                    <div className="p-3.5 flex flex-wrap gap-2">
                      <button
                        onClick={() => onOpenSavedRoute?.(r)}
                        className="flex-1 py-2 rounded-xl bg-purple-500 hover:bg-purple-600 text-white text-xs font-semibold transition"
                      >
                        Rotayı Aç
                      </button>
                      {r.googleMapsUrl && (
                        <button
                          onClick={() => openInGoogleMaps(r.googleMapsUrl)}
                          className="px-3.5 py-2 rounded-xl bg-white/[0.07] hover:bg-white/15 border border-white/10 text-xs font-semibold text-purple-200"
                        >
                          🗺️ Maps
                        </button>
                      )}
                      <button
                        onClick={() => handleToggleCompleted(r.id)}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                          r.completed
                            ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                            : 'bg-white/[0.05] border-white/10 text-white/70 hover:text-white'
                        }`}
                      >
                        {r.completed ? '✓ Gezildi' : 'Tamamla'}
                      </button>
                      <button
                        onClick={() => handleDelete(r.id)}
                        className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-400/20 text-red-300 hover:bg-red-500/20 text-xs font-semibold"
                        aria-label="Rotayı sil"
                      >
                        Sil
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : poolByCity.length === 0 ? (
            <div className="max-w-md mx-auto my-12 rounded-3xl p-6 bg-white/[0.03] border border-white/10 text-center">
              <div className="text-4xl mb-3">❤️</div>
              <h2 className="text-base font-bold">Gezi havuzun boş</h2>
              <p className="text-xs text-white/55 mt-2">
                Keşfet veya Swipe ekranında beğendiğin yerler burada otomatik birikir ve tek tıkla rotaya dönüştürülebilir.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {poolByCity.map(group => (
                <div key={group.cityId} className="rounded-2xl p-4 bg-white/[0.03] border border-white/10">
                  <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                    <div>
                      <h3 className="font-bold text-base">{group.cityName}</h3>
                      <p className="text-xs text-white/50">{group.places.length} beğenilen mekan</p>
                    </div>
                    <button
                      onClick={() => onBuildRouteFromPool?.(group.cityId, group.cityName, group.places)}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 text-xs font-semibold text-white active:scale-95 transition"
                    >
                      ✨ Bu Yerlerden Rota Oluştur →
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {group.places.map(p => (
                      <div
                        key={p.id}
                        className="rounded-xl p-2.5 bg-white/[0.04] border border-white/10 flex items-center gap-3"
                      >
                        <div
                          onClick={() => setDetailPlace(p)}
                          className="w-12 h-12 rounded-lg overflow-hidden bg-white/5 flex-shrink-0 cursor-pointer"
                        >
                          {p.image && <img src={p.image} alt={p.name} loading="lazy" className="w-full h-full object-cover" />}
                        </div>
                        <div onClick={() => setDetailPlace(p)} className="flex-1 min-w-0 cursor-pointer">
                          <p className="font-semibold text-xs text-white truncate">{p.name}</p>
                          <p className="text-[10.5px] text-white/50 truncate">{p.district || p.category} · {p.duration || 60} dk</p>
                        </div>
                        <button
                          onClick={() => handleRemoveFromPool(p)}
                          className="text-white/40 hover:text-red-300 text-xs px-1.5"
                          aria-label="Kaldır"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {detailPlace && (
        <PlaceDetailPage
          place={detailPlace}
          cityName={detailPlace.cityName}
          onBack={() => setDetailPlace(null)}
        />
      )}
    </div>
  )
}
