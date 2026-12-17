import { useMemo, useState } from 'react'
import Sidebar from '../components/Sidebar'
import { readJSON, KEYS, deleteSavedRoute } from '../lib/storage'
import { openInGoogleMaps } from '../lib/maps'

export default function SavedRoutesPage({ onNavigate, onOpenSavedRoute, onQuickRoute }) {
  const [routes, setRoutes] = useState(() => readJSON(KEYS.SAVED_ROUTES, []))
  const [completed] = useState(() => readJSON(KEYS.COMPLETED_TRIPS, []))
  const likedPool = useMemo(() => readJSON(KEYS.LIKED_POOL, []), [])

  // Beğenilen yer havuzunu şehre göre grupla
  const poolByCity = useMemo(() => {
    const map = {}
    for (const item of likedPool) {
      const cid = item.cityId || 'diger'
      if (!map[cid]) map[cid] = []
      map[cid].push(item)
    }
    return Object.entries(map)
  }, [likedPool])

  const handleDelete = (id) => {
    setRoutes(deleteSavedRoute(id))
  }

  return (
    <div className="h-full flex bg-[#0a0617] text-white overflow-hidden">
      <Sidebar active="routes" onNavigate={onNavigate} />

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <header className="flex-shrink-0 px-4 lg:px-6 pt-5 pb-3 border-b border-white/[0.06] flex items-center justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight">Rotalarım</h1>
            <p className="text-[12px] text-white/55 mt-0.5">
              {routes.length} kayıtlı rota · {completed.length} tamamlanan gezi
            </p>
          </div>
          <button
            onClick={() => onNavigate?.('fab')}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 text-white text-[12px] font-bold active:scale-95 transition"
          >
            + Yeni Rota
          </button>
        </header>

        <main className="flex-1 overflow-y-auto px-4 lg:px-6 py-5 space-y-7">
          {/* KAYDEDİLEN ROTALAR */}
          <section>
            <h2 className="text-[15px] font-bold mb-3">Kaydedilen Rotalar ({routes.length})</h2>
            {routes.length === 0 ? (
              <div className="p-8 rounded-2xl border border-white/10 bg-white/[0.03] text-center space-y-2">
                <div className="text-3xl">🗺️</div>
                <p className="text-[14px] font-semibold text-white">Henüz kaydedilmiş rotan yok</p>
                <p className="text-[12px] text-white/55 max-w-sm mx-auto">
                  Bir şehir seçip beğendiğin yerlerle rota oluşturduktan sonra "Kaydet" butonuna basarak burada saklayabilirsin.
                </p>
                <button
                  onClick={() => onNavigate?.('fab')}
                  className="mt-2 px-4 py-2 rounded-xl bg-purple-500/25 border border-purple-400/40 text-purple-200 text-xs font-semibold"
                >
                  İlk Rotanı Oluştur
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {routes.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl overflow-hidden border border-white/10 bg-white/[0.04] flex flex-col"
                  >
                    <div className="relative h-28 bg-white/[0.06] overflow-hidden">
                      {r.cityImage && (
                        <img src={r.cityImage} alt={r.title} className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none' }} />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                      <div className="absolute top-2.5 left-3 flex gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-purple-500/85 text-[10px] font-bold text-white">
                          {r.totalDays || 1} Gün
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-black/55 text-[10px] font-semibold text-white/85">
                          {r.mode === 'driving' ? '🚗 Araba' : '🚶 Yürüyüş'}
                        </span>
                      </div>
                      <div className="absolute bottom-2.5 left-3 right-3">
                        <h3 className="text-[15px] font-bold text-white truncate">{r.title}</h3>
                        <p className="text-[11px] text-white/65">
                          {r.totalPlaces} durak · {r.totalDistance} km · {new Date(r.savedAt).toLocaleDateString('tr-TR')}
                        </p>
                      </div>
                    </div>
                    <div className="p-3 flex items-center gap-2">
                      <button
                        onClick={() => onOpenSavedRoute?.(r)}
                        className="flex-1 py-2 rounded-xl bg-purple-500/25 border border-purple-400/40 text-purple-100 text-[12px] font-semibold hover:bg-purple-500/35 transition"
                      >
                        Rotayı Aç
                      </button>
                      {r.googleMapsUrl && (
                        <button
                          onClick={() => openInGoogleMaps(r.googleMapsUrl)}
                          className="px-3 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-[12px] font-semibold hover:bg-emerald-500/30 transition"
                        >
                          Google Maps
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(r.id)}
                        className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-400/25 text-red-300 text-[12px] font-semibold hover:bg-red-500/20 transition"
                        title="Sil"
                      >
                        Sil
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* KİŞİSEL BEĞENİ HAVUZUNDAN HIZLI ROTA */}
          {poolByCity.length > 0 && (
            <section>
              <h2 className="text-[15px] font-bold mb-2">Kişisel Gezi Havuzun (Swipe Beğenilerin)</h2>
              <p className="text-[11.5px] text-white/55 mb-3">
                Daha önce beğendiğin yerlerden tek tıkla rota oluşturabilirsin.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {poolByCity.map(([cid, items]) => (
                  <div key={cid} className="p-4 rounded-2xl border border-white/10 bg-white/[0.04] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold capitalize truncate">{cid}</p>
                      <p className="text-[11.5px] text-white/55">{items.length} beğenilen yer</p>
                    </div>
                    <button
                      onClick={() => onQuickRoute?.({ id: cid, name: cid.charAt(0).toUpperCase() + cid.slice(1) }, items)}
                      className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 text-white text-[11.5px] font-bold flex-shrink-0"
                    >
                      Rota Yap →
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* TAMAMLANAN GEZİLER */}
          {completed.length > 0 && (
            <section>
              <h2 className="text-[15px] font-bold mb-3">Tamamlanan Geziler ({completed.length})</h2>
              <div className="space-y-2">
                {completed.map((t) => (
                  <div key={t.id} className="p-3.5 rounded-2xl border border-emerald-400/20 bg-emerald-500/[0.07] flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[13.5px] font-bold text-white">{t.title}</p>
                      <p className="text-[11px] text-white/60">
                        {t.totalPlaces} durak · {t.totalDistance} km · {t.totalDays} gün
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-300">
                      ✓ {new Date(t.completedAt).toLocaleDateString('tr-TR')}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  )
}
