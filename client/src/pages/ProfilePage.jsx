import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import { apiFetch } from '../lib/api'
import Sidebar from '../components/Sidebar'

const HOBBY_OPTIONS = [
  { id: 'tarih',       label: '🏛️ Tarih' },
  { id: 'doğa',        label: '🌿 Doğa' },
  { id: 'sanat',       label: '🎨 Sanat' },
  { id: 'müzik',       label: '🎵 Müzik' },
  { id: 'yemek',       label: '🍽️ Yemek' },
  { id: 'fotoğraf',    label: '📷 Fotoğraf' },
  { id: 'spor',        label: '🏃 Spor' },
  { id: 'mimari',      label: '🏗️ Mimari' },
  { id: 'gece hayati', label: '🌃 Gece Hayatı' },
  { id: 'romantik',    label: '💜 Romantik' },
]

export default function ProfilePage({
  onNavigate,
  onCitySelect,
  onOpenPlace,
  onOpenSavedRoute,
  onBuildRouteFromPool,
}) {
  const {
    user,
    login,
    register,
    logout,
    updateProfile,
    cities,
    homeCityId,
    hobbies,
    favCities,
    favPlaces,
    favEvents,
    attendingEvents,
    likedPool,
    savedRoutes,
    history,
    toggleCollection,
  } = useApp()

  const [activeTab, setActiveTab] = useState('places') // 'places' | 'cities' | 'routes' | 'events' | 'history'
  const [authMode, setAuthMode] = useState('login') // 'login' | 'register'
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' })
  const [authError, setAuthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)

  const [editingProfile, setEditingProfile] = useState(false)
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    city: homeCityId || 'istanbul',
    hobbies: hobbies || [],
  })

  const [resolvedPlaces, setResolvedPlaces] = useState([])
  const [aiProfile, setAiProfile] = useState(user?.aiProfile || null)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')

  useEffect(() => {
    setProfileForm({
      name: user?.name || '',
      city: homeCityId || 'istanbul',
      hobbies: hobbies || [],
    })
    if (user?.aiProfile) setAiProfile(user.aiProfile)
  }, [user, homeCityId, hobbies])

  // Favori + beğeni havuzu mekanlarını sunucudan tek seferde çöz
  useEffect(() => {
    const ids = [...new Set([...favPlaces, ...likedPool].map(String))]
    if (ids.length === 0) {
      setResolvedPlaces([])
      return
    }
    Promise.all(ids.slice(0, 40).map(id => apiFetch(`/api/places/item/${id}`).catch(() => null)))
      .then(list => setResolvedPlaces(list.filter(Boolean)))
  }, [favPlaces, likedPool])

  const favoriteCityObjects = useMemo(() => {
    const set = new Set(favCities.map(String))
    return cities.filter(c => set.has(String(c.id)))
  }, [cities, favCities])

  const completedRoutesCount = useMemo(
    () => savedRoutes.filter(r => r.completed).length,
    [savedRoutes]
  )

  const handleAuthSubmit = async (e) => {
    e.preventDefault()
    setAuthError('')
    setAuthBusy(true)
    try {
      if (authMode === 'login') {
        await login({ email: authForm.email, password: authForm.password })
      } else {
        await register({ name: authForm.name, email: authForm.email, password: authForm.password, city: homeCityId })
      }
      setAuthForm({ name: '', email: '', password: '' })
    } catch (err) {
      setAuthError(err.message || 'İşlem başarısız.')
    } finally {
      setAuthBusy(false)
    }
  }

  const handleProfileSave = async (e) => {
    e.preventDefault()
    await updateProfile(profileForm)
    setEditingProfile(false)
  }

  const toggleHobby = (id) => {
    setProfileForm(prev => ({
      ...prev,
      hobbies: prev.hobbies.includes(id)
        ? prev.hobbies.filter(x => x !== id)
        : [...prev.hobbies, id],
    }))
  }

  const handleAnalyzeAiPersonality = async () => {
    const ids = [...new Set([...likedPool, ...favPlaces])].map(Number).filter(Number.isFinite)
    if (ids.length === 0) {
      setAiError('Analiz için önce en az birkaç mekan beğenmelisin.')
      return
    }
    setAiLoading(true)
    setAiError('')
    try {
      const res = await apiFetch('/api/ai/profile', {
        method: 'POST',
        body: { cityId: homeCityId, likedIds: ids, skippedIds: [] },
      })
      if (res?.profile) {
        setAiProfile(res.profile)
        await updateProfile({ aiProfile: res.profile })
      }
    } catch (err) {
      setAiError(err.data?.hint || err.message || 'AI servisi şu an yapılandırılmamış.')
    } finally {
      setAiLoading(false)
    }
  }

  return (
    <div className="h-full flex bg-[#090614] text-white overflow-hidden">
      <Sidebar active="profile" onNavigate={onNavigate} />

      <div className="flex-1 min-w-0 overflow-y-auto overscroll-contain">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-12 space-y-6">

          {/* PROFİL ÜST KARTI */}
          <div className="rounded-3xl p-5 sm:p-6 bg-white/[0.04] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-extrabold text-white flex-shrink-0"
                style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)' }}
              >
                {user?.name ? user.name.slice(0, 2).toUpperCase() : '👤'}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-extrabold">{user?.name || 'Misafir Gezgin'}</h1>
                  {user?.role === 'admin' && (
                    <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-amber-500/25 text-amber-200 border border-amber-400/40">
                      ADMIN
                    </span>
                  )}
                </div>
                <p className="text-[12.5px] text-white/55 mt-0.5">
                  {user ? user.email : 'Verilerini cihazlar arasında saklamak için giriş yap veya hesap oluştur.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setEditingProfile(v => !v)}
                className="px-4 py-2 rounded-xl bg-white/[0.08] border border-white/12 text-[12.5px] font-semibold"
              >
                {editingProfile ? 'İptal' : '✏️ İlgi Alanları & Profil'}
              </button>
              {user && (
                <button
                  onClick={logout}
                  className="px-4 py-2 rounded-xl bg-red-500/15 border border-red-400/30 text-red-200 text-[12.5px] font-semibold"
                >
                  Çıkış Yap
                </button>
              )}
            </div>
          </div>

          {/* KİŞİSEL İSTATİSTİKLER */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <StatCard label="Favori Şehir" value={favCities.length} />
            <StatCard label="Beğenilen Yer" value={new Set([...favPlaces, ...likedPool]).size} />
            <StatCard label="Kayıtlı Rota" value={savedRoutes.length} />
            <StatCard label="Tamamlanan Gezi" value={completedRoutesCount} />
            <StatCard label="Etkinlik" value={new Set([...favEvents, ...attendingEvents]).size} />
          </div>

          {/* GİRİŞ / KAYIT FORMU (Misafirler için) */}
          {!user && (
            <div className="rounded-3xl p-5 bg-gradient-to-br from-purple-900/30 to-pink-900/20 border border-purple-400/30 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="text-[16px] font-bold">Hesabınla Senkronize Et</h2>
                  <p className="text-[12px] text-white/65">
                    Beğendiğin yerler, favorilerin ve rotaların hesabına otomatik aktarılır.
                  </p>
                </div>
                <div className="inline-flex p-1 rounded-xl bg-black/30 border border-white/10">
                  <button
                    onClick={() => { setAuthMode('login'); setAuthError('') }}
                    className={`px-3 py-1.5 rounded-lg text-[12px] font-bold ${authMode === 'login' ? 'bg-purple-600 text-white' : 'text-white/65'}`}
                  >
                    Giriş Yap
                  </button>
                  <button
                    onClick={() => { setAuthMode('register'); setAuthError('') }}
                    className={`px-3 py-1.5 rounded-lg text-[12px] font-bold ${authMode === 'register' ? 'bg-purple-600 text-white' : 'text-white/65'}`}
                  >
                    Kayıt Ol
                  </button>
                </div>
              </div>

              <form onSubmit={handleAuthSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {authMode === 'register' && (
                  <input
                    required
                    value={authForm.name}
                    onChange={(e) => setAuthForm(f => ({ ...f, name: e.target.value }))}
                    placeholder="Ad Soyad"
                    className="px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-[13px]"
                  />
                )}
                <input
                  required
                  type="email"
                  value={authForm.email}
                  onChange={(e) => setAuthForm(f => ({ ...f, email: e.target.value }))}
                  placeholder="E-posta adresi"
                  className="px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-[13px]"
                />
                <input
                  required
                  type="password"
                  minLength={6}
                  value={authForm.password}
                  onChange={(e) => setAuthForm(f => ({ ...f, password: e.target.value }))}
                  placeholder="Şifre (en az 6 karakter)"
                  className="px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-[13px]"
                />
                <button
                  type="submit"
                  disabled={authBusy}
                  className="sm:col-span-3 py-2.5 rounded-xl font-bold text-[13.5px] text-white disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)' }}
                >
                  {authBusy ? 'İşleniyor...' : authMode === 'login' ? 'Giriş Yap' : 'Hesap Oluştur'}
                </button>
              </form>
              {authError && <p className="text-[12.5px] text-red-300 font-semibold">{authError}</p>}
            </div>
          )}

          {/* PROFİL & İLGİ ALANI DÜZENLEME */}
          {editingProfile && (
            <form onSubmit={handleProfileSave} className="rounded-3xl p-5 bg-white/[0.04] border border-white/10 space-y-4">
              <h2 className="text-[16px] font-bold">Profil & İlgi Alanları</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-white/55 font-semibold block mb-1">İsim</label>
                  <input
                    value={profileForm.name}
                    onChange={(e) => setProfileForm(f => ({ ...f, name: e.target.value }))}
                    placeholder="Adın"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/30 border border-white/10 text-[13px]"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-white/55 font-semibold block mb-1">Yaşadığın / Varsayılan Şehir</label>
                  <select
                    value={profileForm.city}
                    onChange={(e) => setProfileForm(f => ({ ...f, city: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/30 border border-white/10 text-[13px]"
                  >
                    {cities.filter(c => !c.isTour).sort((a, b) => a.name.localeCompare(b.name, 'tr')).map(c => (
                      <option key={c.id} value={c.id} className="bg-[#120d26]">{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-[11px] text-white/55 font-semibold block mb-2">İlgi Alanların</label>
                <div className="flex flex-wrap gap-2">
                  {HOBBY_OPTIONS.map(h => {
                    const on = profileForm.hobbies.includes(h.id)
                    return (
                      <button
                        type="button"
                        key={h.id}
                        onClick={() => toggleHobby(h.id)}
                        className={`px-3 py-1.5 rounded-full text-[12px] font-semibold border ${
                          on ? 'bg-purple-600 border-purple-400 text-white' : 'bg-white/[0.04] border-white/10 text-white/65'
                        }`}
                      >
                        {h.label}
                      </button>
                    )
                  })}
                </div>
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-purple-600 font-bold text-[13px]">
                Değişiklikleri Kaydet
              </button>
            </form>
          )}

          {/* AI SEYAHAT KİŞİLİĞİ */}
          <div className="rounded-3xl p-5 bg-white/[0.04] border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[15.5px] font-bold">✨ AI Seyahat Kişiliği</h2>
                <p className="text-[12px] text-white/55">
                  Beğendiğin mekanlara göre Gemini AI ile kişiselleştirilmiş gezi profilini çıkar.
                </p>
              </div>
              <button
                onClick={handleAnalyzeAiPersonality}
                disabled={aiLoading}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-[12.5px] disabled:opacity-50"
              >
                {aiLoading ? 'Analiz ediliyor...' : aiProfile ? 'Yeniden Analiz Et' : 'Kişiliğimi Analiz Et'}
              </button>
            </div>
            {aiError && <p className="text-[12px] text-amber-300">{aiError}</p>}
            {aiProfile && (
              <div className="p-4 rounded-2xl bg-purple-500/15 border border-purple-400/35 space-y-1.5">
                <div className="text-[16px] font-extrabold text-purple-100">{aiProfile.badge}</div>
                <p className="text-[13px] text-white/85">{aiProfile.tagline}</p>
                {Array.isArray(aiProfile.quirks) && aiProfile.quirks.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {aiProfile.quirks.map((q, i) => (
                      <span key={i} className="text-[11px] px-2.5 py-0.5 rounded-full bg-black/30 text-purple-200">
                        {q}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* SEKMELER */}
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {[
              { id: 'places',  label: `Beğenilen Yerler (${resolvedPlaces.length})` },
              { id: 'cities',  label: `Favori Şehirler (${favoriteCityObjects.length})` },
              { id: 'routes',  label: `Rotalarım (${savedRoutes.length})` },
              { id: 'events',  label: `Etkinliklerim (${new Set([...favEvents, ...attendingEvents]).size})` },
              { id: 'history', label: `Keşif Geçmişi (${history.length})` },
            ].map(t => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-4 py-2 rounded-xl text-[12.5px] font-bold whitespace-nowrap border ${
                  activeTab === t.id
                    ? 'bg-purple-600 border-purple-400 text-white'
                    : 'bg-white/[0.04] border-white/10 text-white/65'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* SEKME İÇERİĞİ */}
          {activeTab === 'places' && (
            <div className="space-y-4">
              {resolvedPlaces.length > 0 && (
                <div className="flex justify-end">
                  <button
                    onClick={() => onBuildRouteFromPool?.(resolvedPlaces)}
                    className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-[12.5px]"
                  >
                    🧭 Beğenilen Yerlerle Rota Oluştur ({resolvedPlaces.length})
                  </button>
                </div>
              )}
              {resolvedPlaces.length === 0 ? (
                <EmptyState text="Henüz beğendiğin veya favorilediğin bir gezi noktası yok." />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {resolvedPlaces.map(p => (
                    <div
                      key={p.id}
                      onClick={() => onOpenPlace?.(p, p.cityName)}
                      className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 hover:border-purple-400/40 cursor-pointer flex gap-3"
                    >
                      <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#18122e] flex-shrink-0">
                        {p.image && <img src={p.image} alt={p.name} className="w-full h-full object-cover" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[14px] font-bold truncate">{p.name}</div>
                        <div className="text-[11.5px] text-white/55 truncate">{p.cityName}{p.district ? ` · ${p.district}` : ''}</div>
                        <button
                          onClick={(e) => { e.stopPropagation(); toggleCollection('place', p.id) }}
                          className="text-[11px] text-pink-300 mt-1.5 font-semibold"
                        >
                          Favoriden Kaldır
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'cities' && (
            favoriteCityObjects.length === 0 ? (
              <EmptyState text="Henüz favori şehrin yok." />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {favoriteCityObjects.map(c => (
                  <button
                    key={c.id}
                    onClick={() => onCitySelect?.(c)}
                    className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 hover:border-purple-400/40 text-left"
                  >
                    <div className="text-[15px] font-bold">{c.name}</div>
                    <div className="text-[11.5px] text-white/55 mt-0.5">{c.region} · {c.placeCount} yer</div>
                  </button>
                ))}
              </div>
            )
          )}

          {activeTab === 'routes' && (
            savedRoutes.length === 0 ? (
              <EmptyState text="Henüz kayıtlı rotan yok." />
            ) : (
              <div className="space-y-3">
                {savedRoutes.map(rt => (
                  <div key={rt.id} className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-[15px] font-bold">{rt.title} {rt.completed ? '✓' : ''}</div>
                      <div className="text-[12px] text-white/55">{rt.cityName} · {(rt.stops || []).length} durak · {rt.totalDistance} km</div>
                    </div>
                    <button
                      onClick={() => onOpenSavedRoute?.(rt)}
                      className="px-4 py-2 rounded-xl bg-purple-600 text-white text-[12.5px] font-bold"
                    >
                      Rotayı Aç →
                    </button>
                  </div>
                ))}
              </div>
            )
          )}

          {activeTab === 'events' && (
            <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2 text-[13px] text-white/75">
              <p>Favori etkinlik sayısı: <b>{favEvents.length}</b> · Katılmak istediğin etkinlik: <b>{attendingEvents.length}</b></p>
              <button onClick={() => onNavigate?.('events')} className="px-4 py-2 rounded-xl bg-purple-600 text-white font-bold text-[12.5px]">
                Etkinlik Modülüne Git →
              </button>
            </div>
          )}

          {activeTab === 'history' && (
            history.length === 0 ? (
              <EmptyState text="Keşif geçmişin henüz boş." />
            ) : (
              <div className="space-y-2">
                {history.map((h, i) => (
                  <div key={`${h.id}-${i}`} className="p-3 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold truncate">{h.name}</div>
                      <div className="text-[11px] text-white/50">{h.cityName || h.cityId} · {new Date(h.visitedAt).toLocaleString('tr-TR')}</div>
                    </div>
                    <span className="text-[11px] text-purple-300 font-semibold uppercase">{h.type}</span>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  )
}

function StatCard({ label, value }) {
  return (
    <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
      <div className="text-2xl font-extrabold text-white">{value}</div>
      <div className="text-[11px] text-white/55 font-semibold mt-0.5">{label}</div>
    </div>
  )
}

function EmptyState({ text }) {
  return (
    <div className="p-8 rounded-2xl bg-white/[0.03] border border-white/10 text-center text-[13px] text-white/55">
      {text}
    </div>
  )
}
