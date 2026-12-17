import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import { buildGoogleMapsRouteUrl } from '../lib/api'
import Sidebar from '../components/Sidebar'

export default function SavedRoutesPage({ onNavigate, onOpenSavedRoute }) {
  const { savedRoutes, toggleRouteCompleted, deleteSavedRoute } = useApp()
  const [filter, setFilter] = useState('all') // 'all' | 'planned' | 'completed'

  const filtered = useMemo(() => {
    if (filter === 'planned') return savedRoutes.filter(r => !r.completed)
    if (filter === 'completed') return savedRoutes.filter(r => r.completed)
    return savedRoutes
  }, [savedRoutes, filter])

  return (
    <div className="h-full flex bg-[#090614] text-white overflow-hidden">
      <Sidebar active="routes" onNavigate={onNavigate} />

      <div className="flex-1 min-w-0 overflow-y-auto overscroll-contain">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-12 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-purple-300">
                KİŞİSEL SEYAHAT PLANLARIM
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">Rotalarım</h1>
              <p className="text-[13px] text-white/55 mt-1">
                Kaydettiğin tüm rotalar, tamamlanan geziler ve tek tıkla Google Maps navigasyonu.
              </p>
            </div>

            <button
              onClick={() => onNavigate?.('fab')}
              className="px-4 py-2.5 rounded-xl font-bold text-[13px] text-white"
              style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)' }}
            >
              + Yeni Rota Oluştur
            </button>
          </div>

          <div className="flex gap-2">
            {[
              { key: 'all', label: `Tümü (${savedRoutes.length})` },
              { key: 'planned', label: `Planlanan (${savedRoutes.filter(r => !r.completed).length})` },
              { key: 'completed', label: `Tamamlanan (${savedRoutes.filter(r => r.completed).length})` },
            ].map(t => (
              <button
                key={t.key}
                onClick={() => setFilter(t.key)}
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold border ${
                  filter === t.key
                    ? 'bg-purple-500/25 border-purple-400/50 text-purple-100'
                    : 'bg-white/[0.04] border-white/10 text-white/60'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl p-8 text-center bg-white/[0.03] border border-white/10 space-y-3">
              <div className="text-4xl">🧭</div>
              <h3 className="text-[16px] font-bold">Henüz kaydedilmiş rotan yok</h3>
              <p className="text-[13px] text-white/60 max-w-md mx-auto">
                Bir şehir seçip beğendiğin yerlerle rota oluşturduktan sonra "Rotayı Kaydet" butonuna basarak planlarını burada saklayabilirsin.
              </p>
              <button
                onClick={() => onNavigate?.('cities')}
                className="px-5 py-2.5 rounded-xl bg-purple-600 text-white font-bold text-[13px]"
              >
                Şehirleri Keşfet →
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.map(rt => {
                const mapsUrl = rt.googleMapsUrl || buildGoogleMapsRouteUrl(rt.stops || [], rt.mode || 'walking')
                return (
                  <div
                    key={rt.id}
                    className={`rounded-2xl p-4 bg-white/[0.04] border transition space-y-3 ${
                      rt.completed ? 'border-emerald-400/40' : 'border-white/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-200">
                            {rt.cityName}
                          </span>
                          {rt.completed && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                              ✓ Tamamlandı
                            </span>
                          )}
                        </div>
                        <h3 className="text-[16px] font-extrabold mt-1">{rt.title}</h3>
                        <p className="text-[12px] text-white/55 mt-0.5">
                          📍 {(rt.stops || []).length} durak · {rt.totalDays || 1} gün · {rt.totalDistance || 0} km · {rt.mode === 'driving' ? '🚗 Araç' : '🚶 Yürüyüş'}
                        </p>
                      </div>
                      <button
                        onClick={() => deleteSavedRoute(rt.id)}
                        className="text-[12px] text-white/40 hover:text-red-400 px-2 py-1"
                        title="Rotayı sil"
                      >
                        Sil
                      </button>
                    </div>

                    {/* Durak önizleme */}
                    <div className="flex flex-wrap gap-1.5">
                      {(rt.stops || []).slice(0, 5).map((s, idx) => (
                        <span key={idx} className="text-[11px] px-2.5 py-1 rounded-lg bg-white/[0.05] text-white/80">
                          {idx + 1}. {s.name}
                        </span>
                      ))}
                      {(rt.stops || []).length > 5 && (
                        <span className="text-[11px] px-2 py-1 text-white/50">+{rt.stops.length - 5} durak</span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        onClick={() => onOpenSavedRoute?.(rt)}
                        className="flex-1 py-2 px-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-[12.5px]"
                      >
                        Haritada & Programda Aç
                      </button>
                      {mapsUrl && (
                        <a
                          href={mapsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="py-2 px-3 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 font-bold text-[12.5px]"
                        >
                          Google Maps ↗
                        </a>
                      )}
                      <button
                        onClick={() => toggleRouteCompleted(rt.id)}
                        className="py-2 px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-[12px] font-semibold"
                      >
                        {rt.completed ? 'Geri Al' : '✓ Tamamladım'}
                      </button>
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
