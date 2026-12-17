import { useEffect, useMemo, useState } from 'react'
import Sidebar from '../components/Sidebar'
import {
  KEYS,
  readJSON,
  writeJSON,
  getUserToken,
  setUserToken,
  hydrateFromServerUser,
  scheduleUserSync,
} from '../lib/storage'

const HOBBY_OPTIONS = [
  { id: 'tarih', label: 'Tarih' },
  { id: 'muze', label: 'Müze' },
  { id: 'doga', label: 'Doğa' },
  { id: 'lezzet', label: 'Lezzet' },
  { id: 'fotograf', label: 'Fotoğraf' },
  { id: 'muzik', label: 'Müzik' },
  { id: 'sanat', label: 'Sanat' },
  { id: 'deniz', label: 'Deniz' },
  { id: 'gece', label: 'Gece Hayatı' },
  { id: 'alisveris', label: 'Alışveriş' },
]

export default function ProfilePage({ userInterests = [], onBack, onLogout, onNavigate, onInterestsChange }) {
  const [profile, setProfile] = useState(() => readJSON(KEYS.PROFILE, { name: '', email: '', city: '', hobbies: [] }))
  const [editOpen, setEditOpen] = useState(false)
  const [authMode, setAuthMode] = useState(null) // 'login' | 'register' | null
  const [authUser, setAuthUser] = useState(null)
  const [authError, setAuthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [formEmail, setFormEmail] = useState('')
  const [formPass, setFormPass] = useState('')
  const [formName, setFormName] = useState('')

  useEffect(() => {
    if (userInterests.length > 0 && (!profile.hobbies || profile.hobbies.length === 0)) {
      const next = { ...profile, hobbies: userInterests }
      setProfile(next)
      writeJSON(KEYS.PROFILE, next)
    }
  }, [userInterests])

  useEffect(() => {
    const token = getUserToken()
    if (!token) return
    fetch('/api/user/me', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) {
          setAuthUser(data.user)
          hydrateFromServerUser(data.user)
          setProfile(readJSON(KEYS.PROFILE, {}))
        }
      })
      .catch(() => {})
  }, [])

  const stats = useMemo(() => {
    const favCities = readJSON(KEYS.FAV_CITIES, [])
    const favPlaces = readJSON(KEYS.FAV_PLACES, [])
    const favEvents = readJSON(KEYS.FAV_EVENTS, [])
    const savedRoutes = readJSON(KEYS.SAVED_ROUTES, [])
    const completedTrips = readJSON(KEYS.COMPLETED_TRIPS, [])
    const recentPlaces = readJSON(KEYS.RECENT_PLACES, [])
    return {
      routes: savedRoutes.length,
      places: favPlaces.length,
      cities: favCities.length,
      events: favEvents.length,
      completed: completedTrips.length,
      recent: recentPlaces.length,
    }
  }, [profile, authUser])

  const handleSaveProfile = (next) => {
    setProfile(next)
    writeJSON(KEYS.PROFILE, next)
    onInterestsChange?.(next.hobbies || [])
    scheduleUserSync()
    setEditOpen(false)
  }

  const handleAuthSubmit = async (e) => {
    e.preventDefault()
    setAuthError('')
    setAuthBusy(true)
    try {
      const endpoint = authMode === 'register' ? '/api/user/register' : '/api/user/login'
      const body =
        authMode === 'register'
          ? {
              name: formName,
              email: formEmail,
              password: formPass,
              city: profile.city || '',
              initialData: {
                hobbies: profile.hobbies || [],
                favCities: readJSON(KEYS.FAV_CITIES, []),
                favPlaces: readJSON(KEYS.FAV_PLACES, []),
                favEvents: readJSON(KEYS.FAV_EVENTS, []),
                savedRoutes: readJSON(KEYS.SAVED_ROUTES, []),
                completedTrips: readJSON(KEYS.COMPLETED_TRIPS, []),
                recentPlaces: readJSON(KEYS.RECENT_PLACES, []),
              },
            }
          : { email: formEmail, password: formPass }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) {
        setAuthError(data.message || 'İşlem başarısız oldu.')
        setAuthBusy(false)
        return
      }
      setUserToken(data.token)
      setAuthUser(data.user)
      hydrateFromServerUser(data.user)
      setProfile(readJSON(KEYS.PROFILE, {}))
      setAuthMode(null)
      setFormPass('')
    } catch {
      setAuthError('Sunucuya bağlanılamadı.')
    } finally {
      setAuthBusy(false)
    }
  }

  const handleSignOut = () => {
    setUserToken('')
    setAuthUser(null)
    onLogout?.()
  }

  const displayName = profile.name?.trim() || authUser?.name || 'Gezgin'
  const displayEmail = authUser?.email || profile.email?.trim() || 'Misafir oturumu (yerel kayıt)'
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'G'

  return (
    <div className="h-full flex bg-[#0a0617] text-white overflow-hidden">
      <Sidebar active="profile" onNavigate={onNavigate} />

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <header className="flex-shrink-0 px-4 lg:px-6 pt-5 pb-3 border-b border-white/[0.06] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="lg:hidden w-9 h-9 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-center">
              ←
            </button>
            <h1 className="text-[20px] font-bold tracking-tight">Profilim</h1>
          </div>
          <button
            onClick={() => setEditOpen(true)}
            className="px-3.5 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 text-[12px] font-semibold hover:bg-white/[0.10]"
          >
            Profili Düzenle
          </button>
        </header>

        <main className="flex-1 overflow-y-auto px-4 lg:px-6 py-5">
          <div className="max-w-2xl mx-auto space-y-6">
            {/* PROFİL KARTI */}
            <div className="rounded-3xl p-5 border border-white/10 bg-white/[0.04] flex flex-col sm:flex-row sm:items-center gap-4">
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center text-[22px] font-extrabold text-white flex-shrink-0"
                style={{ background: 'linear-gradient(135deg, #A855F7 0%, #EC4899 100%)' }}
              >
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-[20px] font-bold">{displayName}</h2>
                  {authUser ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/35">
                      ✓ Hesap Senkronize
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-200 border border-amber-400/30">
                      Misafir
                    </span>
                  )}
                </div>
                <p className="text-[12.5px] text-white/55 mt-0.5">{displayEmail}</p>
                {profile.city && (
                  <p className="text-[12px] text-purple-300 mt-1">📍 {profile.city}</p>
                )}
              </div>
              {!authUser && (
                <div className="flex gap-2">
                  <button
                    onClick={() => { setAuthMode('login'); setAuthError('') }}
                    className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-[12px] font-semibold"
                  >
                    Giriş Yap
                  </button>
                  <button
                    onClick={() => { setAuthMode('register'); setAuthError('') }}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 text-[12px] font-bold"
                  >
                    Kayıt Ol
                  </button>
                </div>
              )}
            </div>

            {/* İSTATİSTİKLER */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              <StatTile label="Rota" value={stats.routes} onClick={() => onNavigate?.('routes')} />
              <StatTile label="Favori Yer" value={stats.places} onClick={() => onNavigate?.('favorites')} />
              <StatTile label="Şehir" value={stats.cities} onClick={() => onNavigate?.('favorites')} />
              <StatTile label="Etkinlik" value={stats.events} onClick={() => onNavigate?.('favorites')} />
              <StatTile label="Tamamlanan" value={stats.completed} onClick={() => onNavigate?.('routes')} />
              <StatTile label="Keşif" value={stats.recent} onClick={() => onNavigate?.('discover')} />
            </div>

            {/* İLGİ ALANLARI */}
            <div className="rounded-2xl p-4 border border-white/10 bg-white/[0.03]">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-[13px] font-bold text-white/80 uppercase tracking-wider">İlgi Alanların</h3>
                <button onClick={() => setEditOpen(true)} className="text-[11.5px] text-purple-300 font-semibold">
                  Düzenle
                </button>
              </div>
              {profile.hobbies?.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {profile.hobbies.map((h) => {
                    const opt = HOBBY_OPTIONS.find((o) => o.id === h)
                    return (
                      <span key={h} className="text-[11.5px] font-semibold px-3 py-1 rounded-full bg-purple-500/20 text-purple-200 border border-purple-400/30">
                        {opt?.label || h}
                      </span>
                    )
                  })}
                </div>
              ) : (
                <p className="text-[12px] text-white/45">
                  İlgi alanlarını seçerek ana sayfadaki önerileri kişiselleştirebilirsin.
                </p>
              )}
            </div>

            {/* HIZLI MENÜ */}
            <div className="space-y-2">
              {[
                { label: 'Kaydedilen Rotalarım', desc: `${stats.routes} kayıtlı rota, ${stats.completed} tamamlanan gezi`, key: 'routes', emoji: '🗺️' },
                { label: 'Favori Yerlerim & Şehirlerim', desc: `${stats.places} mekan, ${stats.cities} şehir, ${stats.events} etkinlik`, key: 'favorites', emoji: '❤️' },
                { label: 'Etkinlik Takvimi', desc: 'Şehir içi konser, festival ve atölyeler', key: 'events', emoji: '🎟️' },
                { label: 'İçerik & Veri Yönetim Paneli', desc: '81 il kapsama raporu, mekan ve etkinlik yönetimi', key: 'admin', emoji: '🛡️' },
              ].map((item) => (
                <button
                  key={item.key}
                  onClick={() => onNavigate?.(item.key)}
                  className="w-full p-3.5 rounded-2xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.07] transition flex items-center gap-3 text-left"
                >
                  <span className="w-10 h-10 rounded-xl bg-white/[0.06] flex items-center justify-center text-lg">{item.emoji}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-semibold text-white">{item.label}</p>
                    <p className="text-[11.5px] text-white/50 truncate">{item.desc}</p>
                  </div>
                  <span className="text-white/40">→</span>
                </button>
              ))}
            </div>

            {/* ÇIKIŞ */}
            <button
              onClick={handleSignOut}
              className="w-full py-3 rounded-2xl border border-purple-400/25 bg-purple-500/[0.06] hover:bg-purple-500/[0.12] text-purple-200 text-[13.5px] font-semibold transition"
            >
              {authUser ? 'Hesaptan Çıkış Yap' : 'Başlangıç Ekranına Dön'}
            </button>
          </div>
        </main>
      </div>

      {/* GİRİŞ / KAYIT MODALI */}
      {authMode && (
        <div className="fixed inset-0 z-[5000] bg-black/75 backdrop-blur-md flex items-center justify-center p-4" onClick={() => setAuthMode(null)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAuthSubmit}
            className="w-full max-w-md rounded-3xl p-6 bg-[#131024] border border-white/15 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-bold">
                {authMode === 'register' ? 'Hesap Oluştur' : 'Giriş Yap'}
              </h3>
              <button type="button" onClick={() => setAuthMode(null)} className="text-white/50 hover:text-white">✕</button>
            </div>
            <p className="text-[12px] text-white/60">
              {authMode === 'register'
                ? 'Favorilerin, rotaların ve keşif geçmişin hesabına güvenle senkronize edilir.'
                : 'Kayıtlı rotalarına ve favorilerine erişmek için giriş yap.'}
            </p>
            {authError && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/35 text-red-200 text-xs">{authError}</div>
            )}
            {authMode === 'register' && (
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Ad Soyad"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white outline-none"
              />
            )}
            <input
              type="email"
              required
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              placeholder="E-posta adresi"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white outline-none"
            />
            <input
              type="password"
              required
              minLength={6}
              value={formPass}
              onChange={(e) => setFormPass(e.target.value)}
              placeholder="Şifre (en az 6 karakter)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white outline-none"
            />
            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 text-white font-bold text-sm disabled:opacity-60"
            >
              {authBusy ? 'İşleniyor...' : authMode === 'register' ? 'Kayıt Ol ve Senkronize Et' : 'Giriş Yap'}
            </button>
            <button
              type="button"
              onClick={() => { setAuthMode(authMode === 'register' ? 'login' : 'register'); setAuthError('') }}
              className="w-full text-center text-xs text-purple-300 hover:text-purple-100"
            >
              {authMode === 'register' ? 'Zaten hesabın var mı? Giriş yap' : 'Hesabın yok mu? Kayıt ol'}
            </button>
          </form>
        </div>
      )}

      {/* PROFİL DÜZENLEME MODALI */}
      {editOpen && (
        <EditProfileModal
          profile={profile}
          onSave={handleSaveProfile}
          onClose={() => setEditOpen(false)}
        />
      )}
    </div>
  )
}

function StatTile({ label, value, onClick }) {
  return (
    <button
      onClick={onClick}
      className="p-3 rounded-2xl border border-white/10 bg-white/[0.04] hover:border-purple-400/40 transition text-center"
    >
      <p className="text-[18px] font-extrabold text-white tabular-nums">{value}</p>
      <p className="text-[10.5px] text-white/55 mt-0.5">{label}</p>
    </button>
  )
}

function EditProfileModal({ profile, onSave, onClose }) {
  const [name, setName] = useState(profile.name || '')
  const [city, setCity] = useState(profile.city || '')
  const [hobbies, setHobbies] = useState(Array.isArray(profile.hobbies) ? profile.hobbies : [])

  const toggleHobby = (id) => {
    setHobbies((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  return (
    <div className="fixed inset-0 z-[5000] bg-black/75 backdrop-blur-md flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-3xl p-6 bg-[#131024] border border-white/15 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-bold">Profili Düzenle</h3>
          <button onClick={onClose} className="text-white/50 hover:text-white">✕</button>
        </div>
        <div className="space-y-2.5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Adın"
            className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white outline-none"
          />
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Yaşadığın şehir (ör. Ankara, İstanbul)"
            className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white outline-none"
          />
        </div>
        <div>
          <p className="text-[11px] font-bold text-white/60 uppercase mb-2">İlgi Alanları</p>
          <div className="flex flex-wrap gap-1.5">
            {HOBBY_OPTIONS.map((opt) => {
              const active = hobbies.includes(opt.id)
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleHobby(opt.id)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                    active ? 'bg-purple-500/30 border-purple-400 text-white' : 'bg-white/[0.04] border-white/10 text-white/60'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>
        <button
          onClick={() => onSave({ ...profile, name, city, hobbies })}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 text-white font-bold text-sm"
        >
          Kaydet
        </button>
      </div>
    </div>
  )
}
