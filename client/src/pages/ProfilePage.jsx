import { useEffect, useState } from 'react'
import Sidebar from '../components/Sidebar'
import PlaceDetailPage from './PlaceDetailPage'
import {
  getProfile,
  saveProfile,
  getFavCities,
  getSavedPlaces,
  toggleSavedPlace,
  getFavEventIds,
  getSavedRoutes,
  getRecentPlaces,
  clearAllUserData,
} from '../lib/storage'

const HOBBY_OPTIONS = [
  { id: 'tarih', label: '🏛️ Tarih' },
  { id: 'doğa', label: '🌿 Doğa' },
  { id: 'sanat', label: '🎨 Sanat' },
  { id: 'müzik', label: '🎵 Müzik' },
  { id: 'yemek', label: '🍽️ Yemek' },
  { id: 'fotoğraf', label: '📷 Fotoğraf' },
  { id: 'spor', label: '🏃 Spor' },
  { id: 'mimari', label: '🏗️ Mimari' },
  { id: 'gece hayati', label: '🌃 Gece Hayatı' },
  { id: 'romantik', label: '💜 Romantik' },
]

function getInitials(name) {
  if (!name) return '👤'
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p.charAt(0).toLocaleUpperCase('tr')).join('')
}

export default function ProfilePage({
  userInterests = [],
  onLogout,
  onNavigate,
  onCitySelect,
  onOpenSavedRoute,
}) {
  const [profile, setProfile] = useState(getProfile)
  const [editOpen, setEditOpen] = useState(false)
  const [activeTab, setActiveTab] = useState('places') // 'places' | 'cities' | 'routes' | 'history'
  const [detailPlace, setDetailPlace] = useState(null)

  const [savedPlaces, setSavedPlaces] = useState(getSavedPlaces)
  const [savedRoutes, setSavedRoutes] = useState(getSavedRoutes)
  const [favCityIds] = useState(getFavCities)
  const [favEventIds] = useState(getFavEventIds)
  const [recentPlaces] = useState(getRecentPlaces)
  const [allCities, setAllCities] = useState([])

  // AI Personality analysis state
  const [aiProfile, setAiProfile] = useState(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiMessage, setAiMessage] = useState('')

  useEffect(() => {
    if ((!profile.hobbies || profile.hobbies.length === 0) && userInterests.length > 0) {
      const next = { ...profile, hobbies: userInterests }
      setProfile(next)
      saveProfile(next)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userInterests])

  useEffect(() => {
    fetch('/api/places/cities')
      .then(r => r.ok ? r.json() : [])
      .then(list => setAllCities(Array.isArray(list) ? list : []))
      .catch(() => {})
  }, [])

  const favCityObjects = allCities.filter(c => favCityIds.includes(c.id))
  const completedCount = savedRoutes.filter(r => r.completed).length

  const handleAnalyzePersonality = async () => {
    if (savedPlaces.length === 0) {
      setAiMessage('Analiz için önce en az 1 yer beğenmelisin.')
      return
    }
    setAiLoading(true)
    setAiMessage('')
    try {
      const res = await fetch('/api/ai/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cityId: savedPlaces[0]?.cityId || 'istanbul',
          likedIds: savedPlaces.map(p => p.id),
          skippedIds: [],
          swipeEvents: [],
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setAiMessage(data.error === 'AI_NOT_CONFIGURED'
          ? 'AI analizi için sunucuda GEMINI_API_KEY tanımlanmalıdır.'
          : (data.message || data.error || 'AI analizi yapılamadı.'))
      } else {
        setAiProfile(data.profile)
      }
    } catch {
      setAiMessage('Sunucuya bağlanılamadı.')
    } finally {
      setAiLoading(false)
    }
  }

  const updateProfile = (patch) => {
    const next = { ...profile, ...patch }
    setProfile(next)
    saveProfile(next)
  }

  const handleRemovePlace = (place) => {
    setSavedPlaces(toggleSavedPlace(place))
  }

  const handleLogout = () => {
    clearAllUserData()
    onLogout?.()
  }

  return (
    <div className="h-full flex bg-[#0a0617] text-white overflow-hidden">
      <Sidebar active="profile" onNavigate={onNavigate} />

      <div className="flex-1 min-w-0 overflow-y-auto overscroll-contain">
        <div className="max-w-4xl mx-auto px-5 py-6 space-y-6">
          {/* Profil Başlığı */}
          <div className="rounded-3xl p-5 sm:p-6 bg-white/[0.04] border border-white/10 flex flex-col sm:flex-row items-center gap-5">
            <div
              className="w-24 h-24 rounded-full flex items-center justify-center text-3xl font-bold text-white flex-shrink-0"
              style={{
                background: 'linear-gradient(135deg, #A855F7 0%, #6366F1 50%, #EC4899 100%)',
                boxShadow: '0 14px 34px -8px rgba(168,85,247,0.55)',
              }}
            >
              {getInitials(profile.name)}
            </div>

            <div className="flex-1 text-center sm:text-left min-w-0">
              <h1 className="text-xl font-bold truncate">{profile.name || 'Gezgin Profili'}</h1>
              <p className="text-xs text-white/55 mt-0.5">{profile.email || 'Profil bilgilerini düzenleyerek kişiselleştir'}</p>
              {profile.city && <p className="text-xs text-purple-300 mt-1">📍 {profile.city}</p>}

              {profile.hobbies?.length > 0 && (
                <div className="flex flex-wrap justify-center sm:justify-start gap-1.5 mt-3">
                  {profile.hobbies.map(h => {
                    const opt = HOBBY_OPTIONS.find(o => o.id === h)
                    return (
                      <span key={h} className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-purple-500/15 text-purple-200 border border-purple-400/25">
                        {opt?.label || h}
                      </span>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="flex sm:flex-col gap-2">
              <button
                onClick={() => setEditOpen(true)}
                className="px-4 py-2 rounded-xl bg-purple-500 text-white text-xs font-semibold hover:bg-purple-600 transition"
              >
                ✏️ Profili Düzenle
              </button>
              <button
                onClick={() => onNavigate?.('admin')}
                className="px-4 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-white/80 text-xs font-semibold hover:bg-white/10 transition"
              >
                🛡️ Yönetim Paneli
              </button>
            </div>
          </div>

          {/* Kişisel İstatistikler */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <StatBox value={savedRoutes.length} label="Kayıtlı Rota" />
            <StatBox value={completedCount} label="Tamamlanan Gezi" />
            <StatBox value={savedPlaces.length} label="Beğenilen Yer" />
            <StatBox value={favCityIds.length} label="Favori Şehir" />
            <StatBox value={favEventIds.length} label="Etkinlik" />
          </div>

          {/* AI Gezgin Kişiliği Kartı */}
          <div className="rounded-2xl p-4 bg-gradient-to-r from-purple-500/15 via-pink-500/10 to-blue-500/15 border border-purple-400/25">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-sm font-bold flex items-center gap-1.5">✨ AI Gezgin Kişiliği Analizi</h2>
                <p className="text-xs text-white/60 mt-0.5">
                  Beğendiğin {savedPlaces.length} yer üzerinden seyahat tarzını ve rota ipuçlarını çıkarır.
                </p>
              </div>
              <button
                onClick={handleAnalyzePersonality}
                disabled={aiLoading}
                className="px-4 py-2 rounded-xl bg-purple-500 hover:bg-purple-600 text-xs font-semibold text-white disabled:opacity-50 transition"
              >
                {aiLoading ? 'Analiz ediliyor...' : 'Analiz Et'}
              </button>
            </div>
            {aiMessage && <p className="text-xs text-amber-200 mt-2">{aiMessage}</p>}
            {aiProfile && (
              <div className="mt-3 pt-3 border-t border-white/10 space-y-1.5">
                <p className="text-base font-bold text-purple-200">{aiProfile.badge}</p>
                <p className="text-xs text-white/80">{aiProfile.tagline}</p>
                {Array.isArray(aiProfile.quirks) && aiProfile.quirks.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {aiProfile.quirks.map((q, i) => (
                      <span key={i} className="text-[11px] px-2.5 py-1 rounded-full bg-white/10 text-white/80">{q}</span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sekmeler */}
          <div className="flex gap-2 overflow-x-auto scrollbar-none">
            {[
              { id: 'places', label: `❤️ Beğenilen Yerler (${savedPlaces.length})` },
              { id: 'cities', label: `🏙️ Favori Şehirler (${favCityObjects.length})` },
              { id: 'routes', label: `🗺️ Rotalarım (${savedRoutes.length})` },
              { id: 'history', label: `🕒 Keşif Geçmişi (${recentPlaces.length})` },
            ].map(t => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`flex-shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                  activeTab === t.id
                    ? 'bg-purple-500 text-white border-purple-400'
                    : 'bg-white/[0.04] text-white/65 border-white/10 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Sekme İçerikleri */}
          {activeTab === 'places' && (
            savedPlaces.length === 0 ? (
              <EmptyBox text="Henüz beğendiğin mekan yok. Keşfet veya Swipe üzerinden yer beğenebilirsin." />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {savedPlaces.map(p => (
                  <div key={p.id} className="rounded-2xl p-3 bg-white/[0.04] border border-white/10 flex items-center gap-3">
                    <div
                      onClick={() => setDetailPlace(p)}
                      className="w-14 h-14 rounded-xl overflow-hidden bg-white/5 flex-shrink-0 cursor-pointer"
                    >
                      {p.image && <img src={p.image} alt={p.name} loading="lazy" className="w-full h-full object-cover" />}
                    </div>
                    <div onClick={() => setDetailPlace(p)} className="flex-1 min-w-0 cursor-pointer">
                      <p className="font-bold text-xs text-white truncate">{p.name}</p>
                      <p className="text-[10.5px] text-white/55 truncate">{p.cityName || p.cityId}</p>
                    </div>
                    <button onClick={() => handleRemovePlace(p)} className="text-white/40 hover:text-red-300 text-xs px-1">✕</button>
                  </div>
                ))}
              </div>
            )
          )}

          {activeTab === 'cities' && (
            favCityObjects.length === 0 ? (
              <EmptyBox text="Henüz favori şehir eklemedin." />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {favCityObjects.map(c => (
                  <button
                    key={c.id}
                    onClick={() => onCitySelect?.(c)}
                    className="rounded-2xl p-3 bg-white/[0.04] border border-white/10 hover:border-purple-400/40 text-left transition"
                  >
                    <p className="font-bold text-sm">{c.name}</p>
                    <p className="text-[11px] text-white/50 mt-0.5">📍 {c.placeCount || 0} yer</p>
                  </button>
                ))}
              </div>
            )
          )}

          {activeTab === 'routes' && (
            savedRoutes.length === 0 ? (
              <EmptyBox text="Henüz kayıtlı rotan yok." />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {savedRoutes.map(r => (
                  <button
                    key={r.id}
                    onClick={() => onOpenSavedRoute?.(r)}
                    className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 hover:border-purple-400/40 text-left transition flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate">{r.title}</p>
                      <p className="text-[11px] text-white/55 mt-0.5">
                        {r.totalDays} gün · {r.totalPlaces} durak · {r.totalDistance} km
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-purple-300 flex-shrink-0">
                      {r.completed ? '✓ Gezildi' : 'Aç →'}
                    </span>
                  </button>
                ))}
              </div>
            )
          )}

          {activeTab === 'history' && (
            recentPlaces.length === 0 ? (
              <EmptyBox text="Son incelediğin yerler burada listelenir." />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {recentPlaces.map(p => (
                  <button
                    key={p.id}
                    onClick={() => setDetailPlace(p)}
                    className="rounded-2xl p-3 bg-white/[0.04] border border-white/10 hover:border-purple-400/40 text-left flex items-center gap-3"
                  >
                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-white/5 flex-shrink-0">
                      {p.image && <img src={p.image} alt={p.name} loading="lazy" className="w-full h-full object-cover" />}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-xs truncate">{p.name}</p>
                      <p className="text-[10.5px] text-white/50 truncate">{p.cityName || p.cityId}</p>
                    </div>
                  </button>
                ))}
              </div>
            )
          )}

          {/* Çıkış */}
          <div className="pt-4 border-t border-white/[0.06]">
            <button
              onClick={handleLogout}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold text-red-300 bg-red-500/10 border border-red-400/25 hover:bg-red-500/20 transition"
            >
              Verileri Temizle ve Çıkış Yap
            </button>
          </div>
        </div>
      </div>

      {editOpen && (
        <EditProfileModal
          profile={profile}
          onSave={(p) => { updateProfile(p); setEditOpen(false) }}
          onClose={() => setEditOpen(false)}
        />
      )}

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

function StatBox({ value, label }) {
  return (
    <div className="rounded-2xl p-3 bg-white/[0.04] border border-white/10 text-center">
      <p className="text-xl font-bold text-white">{value}</p>
      <p className="text-[10.5px] text-white/55 mt-0.5">{label}</p>
    </div>
  )
}

function EmptyBox({ text }) {
  return (
    <div className="rounded-2xl p-6 bg-white/[0.03] border border-white/10 text-center text-xs text-white/55">
      {text}
    </div>
  )
}

function EditProfileModal({ profile, onSave, onClose }) {
  const [draft, setDraft] = useState({
    name: profile.name || '',
    email: profile.email || '',
    city: profile.city || '',
    hobbies: profile.hobbies || [],
  })

  const toggleHobby = (id) => {
    setDraft(d => ({
      ...d,
      hobbies: d.hobbies.includes(id) ? d.hobbies.filter(h => h !== id) : [...d.hobbies, id],
    }))
  }

  return (
    <div className="fixed inset-0 z-[5000] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full sm:max-w-md bg-[#0f1729] border-t sm:border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 max-h-[88vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold">Profili Düzenle</h3>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/[0.06] flex items-center justify-center text-xs">✕</button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-[10.5px] text-white/55 uppercase font-bold block mb-1">Ad Soyad</label>
            <input
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="Adın Soyadın"
              className="w-full bg-white/[0.05] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-purple-400"
            />
          </div>
          <div>
            <label className="text-[10.5px] text-white/55 uppercase font-bold block mb-1">E-posta</label>
            <input
              type="email"
              value={draft.email}
              onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              placeholder="ornek@mail.com"
              className="w-full bg-white/[0.05] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-purple-400"
            />
          </div>
          <div>
            <label className="text-[10.5px] text-white/55 uppercase font-bold block mb-1">Yaşadığın Şehir</label>
            <input
              type="text"
              value={draft.city}
              onChange={(e) => setDraft({ ...draft, city: e.target.value })}
              placeholder="İstanbul, Ankara, İzmir..."
              className="w-full bg-white/[0.05] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-purple-400"
            />
          </div>

          <div>
            <label className="text-[10.5px] text-white/55 uppercase font-bold block mb-2">İlgi Alanları</label>
            <div className="flex gap-1.5 flex-wrap">
              {HOBBY_OPTIONS.map(h => {
                const active = draft.hobbies.includes(h.id)
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => toggleHobby(h.id)}
                    className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition ${
                      active
                        ? 'bg-purple-500 text-white border-purple-400'
                        : 'bg-white/[0.04] text-white/65 border-white/10'
                    }`}
                  >
                    {h.label}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <button
          onClick={() => onSave(draft)}
          className="w-full mt-5 py-3 rounded-2xl text-white font-semibold text-sm bg-gradient-to-r from-purple-500 to-pink-500"
        >
          Kaydet
        </button>
      </div>
    </div>
  )
}
