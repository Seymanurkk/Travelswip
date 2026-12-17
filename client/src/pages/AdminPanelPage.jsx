import { useEffect, useState, useCallback } from 'react'
import Sidebar from '../components/Sidebar'
import { getAdminToken, setAdminToken } from '../lib/storage'

const EMPTY_PLACE = {
  cityId: 'istanbul',
  district: '',
  name: '',
  category: 'landmark',
  description: '',
  address: '',
  lat: '',
  lng: '',
  openHours: '09:00-18:00',
  duration: 60,
  image: '',
  visitTip: '',
  dataSource: 'admin_panel',
  verificationStatus: 'verified',
}

const EMPTY_EVENT = {
  cityId: 'istanbul',
  name: '',
  category: 'concert',
  description: '',
  venueName: '',
  venueAddress: '',
  startsAt: '',
  endsAt: '',
  priceFrom: 0,
  isFree: false,
  image: '',
  ticketUrl: '',
  source: '',
  verificationStatus: 'verified',
}

export default function AdminPanelPage({ onNavigate }) {
  const [token, setToken] = useState(() => getAdminToken())
  const [statusInfo, setStatusInfo] = useState(null)
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loginBusy, setLoginBusy] = useState(false)

  const [tab, setTab] = useState('coverage') // coverage | places | events | cities
  const [coverage, setCoverage] = useState(null)
  const [places, setPlaces] = useState([])
  const [events, setEvents] = useState([])
  const [filterCity, setFilterCity] = useState('all')
  const [filterQuery, setFilterQuery] = useState('')
  const [feedback, setFeedback] = useState('')

  const [placeForm, setPlaceForm] = useState(EMPTY_PLACE)
  const [editingPlaceId, setEditingPlaceId] = useState(null)
  const [eventForm, setEventForm] = useState(EMPTY_EVENT)
  const [cityForm, setCityForm] = useState({ name: '', region: 'Marmara', plateCode: '', description: '', image: '' })

  const notify = (msg) => {
    setFeedback(msg)
    setTimeout(() => setFeedback(''), 3000)
  }

  useEffect(() => {
    fetch('/api/admin/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setStatusInfo(d))
      .catch(() => {})
  }, [])

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    }),
    [token]
  )

  const loadCoverage = useCallback(async () => {
    if (!token) return
    const res = await fetch('/api/admin/coverage', { headers: authHeaders() })
    if (res.status === 401) {
      setAdminToken('')
      setToken('')
      return
    }
    if (res.ok) setCoverage(await res.json())
  }, [token, authHeaders])

  const loadPlaces = useCallback(async () => {
    if (!token) return
    const params = new URLSearchParams()
    if (filterCity !== 'all') params.set('cityId', filterCity)
    if (filterQuery.trim()) params.set('q', filterQuery.trim())
    const res = await fetch(`/api/admin/places?${params}`, { headers: authHeaders() })
    if (res.ok) {
      const d = await res.json()
      setPlaces(d.places || [])
    }
  }, [token, authHeaders, filterCity, filterQuery])

  const loadEvents = useCallback(async () => {
    if (!token) return
    const params = new URLSearchParams()
    if (filterCity !== 'all') params.set('cityId', filterCity)
    if (filterQuery.trim()) params.set('q', filterQuery.trim())
    const res = await fetch(`/api/admin/events?${params}`, { headers: authHeaders() })
    if (res.ok) {
      const d = await res.json()
      setEvents(d.events || [])
    }
  }, [token, authHeaders, filterCity, filterQuery])

  useEffect(() => {
    if (!token) return
    loadCoverage()
    if (tab === 'places') loadPlaces()
    if (tab === 'events') loadEvents()
  }, [token, tab, loadCoverage, loadPlaces, loadEvents])

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoginError('')
    setLoginBusy(true)
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      const data = await res.json()
      if (!res.ok) {
        setLoginError(data.message || 'Giriş başarısız.')
        setLoginBusy(false)
        return
      }
      setAdminToken(data.token)
      setToken(data.token)
      setPassword('')
    } catch {
      setLoginError('Sunucuya bağlanılamadı.')
    } finally {
      setLoginBusy(false)
    }
  }

  const handleSavePlace = async (e) => {
    e.preventDefault()
    const url = editingPlaceId ? `/api/admin/places/${editingPlaceId}` : '/api/admin/places'
    const method = editingPlaceId ? 'PUT' : 'POST'
    const res = await fetch(url, {
      method,
      headers: authHeaders(),
      body: JSON.stringify(placeForm),
    })
    const data = await res.json()
    if (!res.ok) {
      notify(`Hata: ${data.message || 'Kaydedilemedi'}`)
      return
    }
    notify(editingPlaceId ? 'Gezi noktası güncellendi ✓' : 'Yeni gezi noktası eklendi ✓')
    setPlaceForm(EMPTY_PLACE)
    setEditingPlaceId(null)
    loadPlaces()
    loadCoverage()
  }

  const handleVerifyPlace = async (p) => {
    const nextStatus = p.verificationStatus === 'verified' ? 'needs_verification' : 'verified'
    const res = await fetch(`/api/admin/places/${p.id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ verificationStatus: nextStatus }),
    })
    if (res.ok) {
      notify('Doğrulama durumu güncellendi ✓')
      loadPlaces()
      loadCoverage()
    }
  }

  const handleDeletePlace = async (id) => {
    if (!confirm('Bu mekan kaydını silmek istediğinize emin misiniz?')) return
    const res = await fetch(`/api/admin/places/${id}`, { method: 'DELETE', headers: authHeaders() })
    if (res.ok) {
      notify('Mekan silindi')
      loadPlaces()
      loadCoverage()
    }
  }

  const handleCreateEvent = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/admin/events', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(eventForm),
    })
    const data = await res.json()
    if (!res.ok) {
      notify(`Hata: ${data.message || 'Etkinlik eklenemedi'}`)
      return
    }
    notify('Yeni etkinlik eklendi ✓')
    setEventForm(EMPTY_EVENT)
    loadEvents()
    loadCoverage()
  }

  const handleToggleEventPublish = async (ev) => {
    const res = await fetch(`/api/admin/events/${ev.id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ isPublished: !ev.isPublished }),
    })
    if (res.ok) {
      notify(ev.isPublished ? 'Etkinlik yayından kaldırıldı' : 'Etkinlik yayına alındı ✓')
      loadEvents()
      loadCoverage()
    }
  }

  const handleCleanupExpired = async () => {
    const res = await fetch('/api/admin/events/cleanup-expired', {
      method: 'POST',
      headers: authHeaders(),
    })
    if (res.ok) {
      const d = await res.json()
      notify(`${d.archivedCount} süresi geçmiş etkinlik pasife çekildi ✓`)
      loadEvents()
      loadCoverage()
    }
  }

  const handleCreateCity = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/admin/cities', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(cityForm),
    })
    const data = await res.json()
    if (!res.ok) {
      notify(`Hata: ${data.message || 'Şehir eklenemedi'}`)
      return
    }
    notify('Yeni şehir eklendi ✓')
    setCityForm({ name: '', region: 'Marmara', plateCode: '', description: '', image: '' })
    loadCoverage()
  }

  // YETKİLENDİRME EKRANI
  if (!token) {
    return (
      <div className="h-full flex bg-[#0a0617] text-white overflow-hidden">
        <Sidebar active="admin" onNavigate={onNavigate} />
        <div className="flex-1 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-3xl p-6 bg-white/[0.04] border border-white/10 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-purple-500/20 border border-purple-400/35 flex items-center justify-center text-xl">🛡️</div>
              <div>
                <h1 className="text-[18px] font-bold">TravelSwipe Yönetim Paneli</h1>
                <p className="text-[11.5px] text-white/55">Yetkili içerik ve veri doğrulama yönetimi</p>
              </div>
            </div>

            {statusInfo && !statusInfo.configured && (
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-amber-200 text-[12px] leading-relaxed">
                <strong>Yapılandırma Gerekli:</strong> {statusInfo.hint}
              </div>
            )}

            {loginError && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/35 text-red-200 text-xs">{loginError}</div>
            )}

            <form onSubmit={handleLogin} className="space-y-3">
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Yönetici şifresi (ADMIN_PASSWORD)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white outline-none focus:border-purple-400/55"
              />
              <button
                type="submit"
                disabled={loginBusy || (statusInfo && !statusInfo.configured)}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 text-white font-bold text-sm disabled:opacity-50"
              >
                {loginBusy ? 'Doğrulanıyor...' : 'Yönetici Girişi Yap'}
              </button>
            </form>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex bg-[#0a0617] text-white overflow-hidden">
      <Sidebar active="admin" onNavigate={onNavigate} />

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <header className="flex-shrink-0 px-4 lg:px-6 pt-4 pb-3 border-b border-white/[0.06] flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-[20px] font-bold">İçerik & 81 İl Veri Yönetim Paneli</h1>
            <p className="text-[11.5px] text-white/55">Şehir, mekan, etkinlik ve veri doğrulama yönetimi</p>
          </div>
          <div className="flex items-center gap-2">
            {[
              { key: 'coverage', label: '81 İl Raporu' },
              { key: 'places', label: 'Gezi Noktaları' },
              { key: 'events', label: 'Etkinlikler' },
              { key: 'cities', label: 'Şehir Ekle' },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`px-3 py-1.5 rounded-xl text-[12px] font-semibold transition ${
                  tab === t.key ? 'bg-purple-500 text-white' : 'bg-white/[0.05] text-white/65 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
            <button
              onClick={() => { setAdminToken(''); setToken('') }}
              className="px-3 py-1.5 rounded-xl bg-red-500/15 border border-red-400/30 text-red-200 text-xs font-semibold"
            >
              Çıkış
            </button>
          </div>
        </header>

        {feedback && (
          <div className="mx-4 lg:mx-6 mt-3 px-4 py-2 rounded-xl bg-purple-500/20 border border-purple-400/40 text-purple-100 text-xs font-semibold">
            {feedback}
          </div>
        )}

        <main className="flex-1 overflow-y-auto px-4 lg:px-6 py-4 space-y-6">
          {/* 1. 81 İL KAPSAMA RAPORU */}
          {tab === 'coverage' && coverage && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Metric label="81 İl Kapsama" value={`${coverage.summary.provincesWithPlaces}/${coverage.summary.totalProvinces}`} sub={`%${coverage.summary.coveragePercent} ilde veri var`} />
                <Metric label="Toplam Mekan" value={coverage.summary.totalPlaces} sub={`${coverage.summary.placesMissingImage} görsel eksik`} />
                <Metric label="Duplicate Mekan" value={coverage.summary.duplicatePlaceCount} sub="Temizlenmeyi bekliyor" />
                <Metric label="Etkinlikler" value={`${coverage.summary.activeEvents} aktif`} sub={`${coverage.summary.expiredEvents} süresi dolmuş`} />
              </div>

              {coverage.duplicatePlaces?.length > 0 && (
                <div className="p-4 rounded-2xl border border-amber-400/30 bg-amber-500/10 space-y-1.5">
                  <h3 className="text-[13.5px] font-bold text-amber-200">
                    ⚠️ Tespit Edilen Duplicate Mekanlar ({coverage.duplicatePlaces.length})
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {coverage.duplicatePlaces.map((d) => (
                      <span key={d.key} className="text-[11px] px-2.5 py-1 rounded-lg bg-black/30 text-amber-100">
                        {d.cityId}: {d.name} (ID: {d.ids.join(', ')})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-white/10 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12px]">
                    <thead className="bg-white/[0.06] text-white/70">
                      <tr>
                        <th className="px-3 py-2.5">Plaka</th>
                        <th className="px-3 py-2.5">İl</th>
                        <th className="px-3 py-2.5">Bölge</th>
                        <th className="px-3 py-2.5">Mekan</th>
                        <th className="px-3 py-2.5">Aktif Etkinlik</th>
                        <th className="px-3 py-2.5">Görsel Eksik</th>
                        <th className="px-3 py-2.5">Durum</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {coverage.provinces.map((p) => (
                        <tr key={p.id} className="hover:bg-white/[0.03]">
                          <td className="px-3 py-2 text-white/55 font-mono">{p.plateCode}</td>
                          <td className="px-3 py-2 font-semibold text-white">{p.name}</td>
                          <td className="px-3 py-2 text-white/60">{p.region}</td>
                          <td className="px-3 py-2 font-bold">{p.placeCount}</td>
                          <td className="px-3 py-2">{p.activeEventCount}</td>
                          <td className="px-3 py-2 text-amber-300">{p.missingImageCount || '—'}</td>
                          <td className="px-3 py-2">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              p.status === 'rich'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : p.status === 'partial'
                                ? 'bg-amber-500/20 text-amber-200'
                                : 'bg-red-500/15 text-red-300'
                            }`}>
                              {p.status === 'rich' ? 'Zengin' : p.status === 'partial' ? 'Kısmi' : 'Veri Eksik'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* 2. GEZİ NOKTALARI CRUD */}
          {tab === 'places' && (
            <div className="space-y-5">
              <form onSubmit={handleSavePlace} className="p-4 rounded-2xl border border-white/10 bg-white/[0.04] space-y-3">
                <h3 className="text-[14px] font-bold">{editingPlaceId ? `Mekan Düzenle (#${editingPlaceId})` : 'Yeni Gezi Noktası Ekle'}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select value={placeForm.cityId} onChange={(e) => setPlaceForm({ ...placeForm, cityId: e.target.value })} className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs">
                    {(coverage?.provinces || []).map((p) => (
                      <option key={p.id} value={p.id} className="bg-[#0b1020]">{p.plateCode} - {p.name}</option>
                    ))}
                  </select>
                  <input required value={placeForm.name} onChange={(e) => setPlaceForm({ ...placeForm, name: e.target.value })} placeholder="Yer adı *" className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <input value={placeForm.district} onChange={(e) => setPlaceForm({ ...placeForm, district: e.target.value })} placeholder="İlçe" className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <select value={placeForm.category} onChange={(e) => setPlaceForm({ ...placeForm, category: e.target.value })} className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs">
                    {['landmark', 'museum', 'nature', 'park', 'beach', 'viewpoint', 'culture', 'food', 'experience', 'gallery', 'shopping'].map((c) => (
                      <option key={c} value={c} className="bg-[#0b1020]">{c}</option>
                    ))}
                  </select>
                  <input value={placeForm.openHours} onChange={(e) => setPlaceForm({ ...placeForm, openHours: e.target.value })} placeholder="Açık saatler (09:00-18:00)" className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <input value={placeForm.image} onChange={(e) => setPlaceForm({ ...placeForm, image: e.target.value })} placeholder="Fotoğraf URL" className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <input value={placeForm.address} onChange={(e) => setPlaceForm({ ...placeForm, address: e.target.value })} placeholder="Açık adres" className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs sm:col-span-2" />
                  <div className="flex gap-2">
                    <input value={placeForm.lat} onChange={(e) => setPlaceForm({ ...placeForm, lat: e.target.value })} placeholder="Enlem (lat)" className="w-1/2 px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                    <input value={placeForm.lng} onChange={(e) => setPlaceForm({ ...placeForm, lng: e.target.value })} placeholder="Boylam (lng)" className="w-1/2 px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  </div>
                </div>
                <textarea value={placeForm.description} onChange={(e) => setPlaceForm({ ...placeForm, description: e.target.value })} placeholder="Açıklama" rows={2} className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                <div className="flex gap-2">
                  <button type="submit" className="px-4 py-2 rounded-xl bg-purple-500 text-white text-xs font-bold">
                    {editingPlaceId ? 'Güncelle' : 'Mekan Ekle'}
                  </button>
                  {editingPlaceId && (
                    <button type="button" onClick={() => { setEditingPlaceId(null); setPlaceForm(EMPTY_PLACE) }} className="px-4 py-2 rounded-xl bg-white/10 text-xs">
                      İptal
                    </button>
                  )}
                </div>
              </form>

              <div className="flex gap-2 flex-wrap">
                <select value={filterCity} onChange={(e) => setFilterCity(e.target.value)} className="px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 text-xs">
                  <option value="all" className="bg-[#0b1020]">Tüm Şehirler</option>
                  {(coverage?.provinces || []).map((p) => (
                    <option key={p.id} value={p.id} className="bg-[#0b1020]">{p.name} ({p.placeCount})</option>
                  ))}
                </select>
                <input value={filterQuery} onChange={(e) => setFilterQuery(e.target.value)} placeholder="Mekan ara..." className="px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 text-xs flex-1" />
                <button onClick={loadPlaces} className="px-3 py-1.5 rounded-xl bg-white/10 text-xs font-semibold">Yenile</button>
              </div>

              <div className="space-y-2">
                {places.slice(0, 80).map((p) => (
                  <div key={p.id} className="p-3 rounded-xl border border-white/10 bg-white/[0.03] flex items-center justify-between gap-3 flex-wrap">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-bold text-white truncate">#{p.id} · {p.name} <span className="text-white/45 font-normal">({p.cityId})</span></p>
                      <p className="text-[11px] text-white/55 truncate">
                        {p.category} · {p.openHours || 'Saat eksik'} · {p.image ? 'Görsel var' : '⚠️ Görsel eksik'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleVerifyPlace(p)}
                        className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold ${
                          p.verificationStatus === 'verified' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-200'
                        }`}
                      >
                        {p.verificationStatus === 'verified' ? '✓ Doğrulandı' : 'Doğrula'}
                      </button>
                      <button
                        onClick={() => {
                          setEditingPlaceId(p.id)
                          setPlaceForm({
                            cityId: p.cityId,
                            district: p.district || '',
                            name: p.name || '',
                            category: p.category || 'landmark',
                            description: p.description || '',
                            address: p.address || '',
                            lat: p.lat ?? '',
                            lng: p.lng ?? '',
                            openHours: p.openHours || '',
                            duration: p.duration || 60,
                            image: p.image || '',
                            visitTip: p.visitTip || '',
                            dataSource: p.dataSource || 'admin_panel',
                            verificationStatus: p.verificationStatus || 'needs_verification',
                          })
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white/10 text-[10.5px] font-semibold"
                      >
                        Düzenle
                      </button>
                      <button onClick={() => handleDeletePlace(p.id)} className="px-2.5 py-1 rounded-lg bg-red-500/15 text-red-300 text-[10.5px] font-semibold">
                        Sil
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. ETKİNLİKLER YÖNETİMİ */}
          {tab === 'events' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-[15px] font-bold">Etkinlik Yönetimi ({events.length})</h3>
                <button onClick={handleCleanupExpired} className="px-3.5 py-2 rounded-xl bg-amber-500/20 border border-amber-400/35 text-amber-200 text-xs font-semibold">
                  Süresi Dolanları Pasife Çek
                </button>
              </div>

              <form onSubmit={handleCreateEvent} className="p-4 rounded-2xl border border-white/10 bg-white/[0.04] space-y-3">
                <h4 className="text-[13.5px] font-bold">Yeni Etkinlik Ekle</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select value={eventForm.cityId} onChange={(e) => setEventForm({ ...eventForm, cityId: e.target.value })} className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs">
                    {(coverage?.provinces || []).map((p) => (
                      <option key={p.id} value={p.id} className="bg-[#0b1020]">{p.name}</option>
                    ))}
                  </select>
                  <input required value={eventForm.name} onChange={(e) => setEventForm({ ...eventForm, name: e.target.value })} placeholder="Etkinlik adı *" className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <select value={eventForm.category} onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })} className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs">
                    {['concert', 'festival', 'workshop', 'exhibition', 'performance', 'comedy', 'sports', 'cinema'].map((c) => (
                      <option key={c} value={c} className="bg-[#0b1020]">{c}</option>
                    ))}
                  </select>
                  <input required type="datetime-local" value={eventForm.startsAt} onChange={(e) => setEventForm({ ...eventForm, startsAt: e.target.value })} className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <input type="datetime-local" value={eventForm.endsAt} onChange={(e) => setEventForm({ ...eventForm, endsAt: e.target.value })} className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <input value={eventForm.venueName} onChange={(e) => setEventForm({ ...eventForm, venueName: e.target.value })} placeholder="Mekan adı" className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <input value={eventForm.image} onChange={(e) => setEventForm({ ...eventForm, image: e.target.value })} placeholder="Görsel URL" className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <input value={eventForm.ticketUrl} onChange={(e) => setEventForm({ ...eventForm, ticketUrl: e.target.value })} placeholder="Bilet / Rezervasyon URL" className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <input value={eventForm.source} onChange={(e) => setEventForm({ ...eventForm, source: e.target.value })} placeholder="Resmi Kaynak" className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                </div>
                <button type="submit" className="px-4 py-2 rounded-xl bg-purple-500 text-white text-xs font-bold">Etkinlik Ekle</button>
              </form>

              <div className="space-y-2">
                {events.slice(0, 60).map((ev) => (
                  <div key={ev.id} className="p-3 rounded-xl border border-white/10 bg-white/[0.03] flex items-center justify-between gap-3 flex-wrap">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-bold text-white truncate">{ev.name}</p>
                      <p className="text-[11px] text-white/55">
                        {ev.cityId} · {new Date(ev.startsAt).toLocaleDateString('tr-TR')} · {ev.isExpired ? 'Süresi Doldu' : 'Aktif'} · {ev.isPublished ? 'Yayında' : 'Yayından Kaldırıldı'}
                      </p>
                    </div>
                    <button
                      onClick={() => handleToggleEventPublish(ev)}
                      className={`px-3 py-1 rounded-lg text-[11px] font-semibold ${
                        ev.isPublished ? 'bg-amber-500/20 text-amber-200' : 'bg-emerald-500/20 text-emerald-200'
                      }`}
                    >
                      {ev.isPublished ? 'Yayından Kaldır' : 'Yayına Al'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. ŞEHİR EKLE */}
          {tab === 'cities' && (
            <form onSubmit={handleCreateCity} className="max-w-lg p-5 rounded-2xl border border-white/10 bg-white/[0.04] space-y-3">
              <h3 className="text-[15px] font-bold">Yeni Şehir / Bölge Ekle</h3>
              <p className="text-[11.5px] text-white/55">Türkiye'nin 81 ili zaten sistemde kayıtlıdır; ek bölge veya özel destinasyon ekleyebilirsiniz.</p>
              <input required value={cityForm.name} onChange={(e) => setCityForm({ ...cityForm, name: e.target.value })} placeholder="Şehir / Bölge Adı *" className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
              <div className="grid grid-cols-2 gap-2.5">
                <input value={cityForm.region} onChange={(e) => setCityForm({ ...cityForm, region: e.target.value })} placeholder="Bölge" className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                <input value={cityForm.plateCode} onChange={(e) => setCityForm({ ...cityForm, plateCode: e.target.value })} placeholder="Plaka kodu" className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
              </div>
              <input value={cityForm.image} onChange={(e) => setCityForm({ ...cityForm, image: e.target.value })} placeholder="Kapak görsel URL" className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
              <textarea value={cityForm.description} onChange={(e) => setCityForm({ ...cityForm, description: e.target.value })} placeholder="Kısa açıklama" rows={2} className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
              <button type="submit" className="px-4 py-2.5 rounded-xl bg-purple-500 text-white text-xs font-bold">Şehir Ekle</button>
            </form>
          )}
        </main>
      </div>
    </div>
  )
}

function Metric({ label, value, sub }) {
  return (
    <div className="p-4 rounded-2xl border border-white/10 bg-white/[0.04]">
      <p className="text-[11px] text-white/55">{label}</p>
      <p className="text-[22px] font-extrabold text-white mt-0.5 tabular-nums">{value}</p>
      <p className="text-[10.5px] text-purple-300 mt-0.5">{sub}</p>
    </div>
  )
}
