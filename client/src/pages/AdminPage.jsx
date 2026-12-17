import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import { apiFetch } from '../lib/api'
import Sidebar from '../components/Sidebar'

export default function AdminPage({ onNavigate }) {
  const { user, isAdmin, login, setupAdmin, cities, refreshCatalog } = useApp()

  const [hasAdmin, setHasAdmin] = useState(true)
  const [authForm, setAuthForm] = useState({ name: 'Yönetici', email: '', password: '' })
  const [authErr, setAuthErr] = useState('')
  const [authBusy, setAuthBusy] = useState(false)

  const [tab, setTab] = useState('coverage') // 'coverage' | 'places' | 'events' | 'cities'
  const [coverage, setCoverage] = useState(null)
  const [eventSystem, setEventSystem] = useState(null)
  const [loading, setLoading] = useState(false)
  const [banner, setBanner] = useState('')

  // Filtreler & Listeler
  const [covFilter, setCovFilter] = useState('all') // 'all' | 'missing' | 'partial' | 'strong'
  const [placeCityFilter, setPlaceCityFilter] = useState('istanbul')
  const [onlyMissingImg, setOnlyMissingImg] = useState(false)
  const [adminPlaces, setAdminPlaces] = useState([])
  const [editingPlace, setEditingPlace] = useState(null)

  const [eventCityFilter, setEventCityFilter] = useState('all')
  const [adminEvents, setAdminEvents] = useState([])

  // Yeni Mekan Formu
  const [newPlace, setNewPlace] = useState({
    cityId: 'ankara',
    district: '',
    name: '',
    category: 'landmark',
    description: '',
    address: '',
    lat: '',
    lng: '',
    openTime: '09:00',
    closeTime: '18:00',
    duration: 60,
    image: '',
    story: '',
    visitTip: '',
    source: 'resmi_kaynak',
    verified: true,
  })

  // Yeni Etkinlik Formu
  const [newEvent, setNewEvent] = useState({
    cityId: 'istanbul',
    name: '',
    category: 'concert',
    venueName: '',
    venueAddress: '',
    startsAt: '',
    endsAt: '',
    isFree: false,
    priceFrom: 250,
    ticketUrl: '',
    image: '',
    description: '',
    source: 'resmi_kaynak',
    verified: true,
  })

  // Yeni Şehir Formu
  const [newCity, setNewCity] = useState({
    id: '',
    name: '',
    region: 'Marmara',
    plateCode: '',
    image: '',
    description: '',
  })

  useEffect(() => {
    apiFetch('/api/auth/admin-status')
      .then(d => setHasAdmin(Boolean(d?.hasAdmin)))
      .catch(() => {})
  }, [])

  const loadCoverage = async () => {
    setLoading(true)
    try {
      const data = await apiFetch('/api/admin/coverage')
      setCoverage(data.coverage)
      setEventSystem(data.eventSystem)
    } catch (err) {
      setBanner(`Hata: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  const loadPlaces = async () => {
    const params = new URLSearchParams()
    if (placeCityFilter !== 'all') params.set('cityId', placeCityFilter)
    if (onlyMissingImg) params.set('onlyMissingImage', '1')
    const data = await apiFetch(`/api/admin/places?${params.toString()}`).catch(() => ({ places: [] }))
    setAdminPlaces(data.places || [])
  }

  const loadEvents = async () => {
    const params = new URLSearchParams()
    if (eventCityFilter !== 'all') params.set('cityId', eventCityFilter)
    const data = await apiFetch(`/api/admin/events?${params.toString()}`).catch(() => ({ events: [] }))
    setAdminEvents(data.events || [])
  }

  useEffect(() => {
    if (!isAdmin) return
    loadCoverage()
  }, [isAdmin])

  useEffect(() => {
    if (isAdmin && tab === 'places') loadPlaces()
  }, [isAdmin, tab, placeCityFilter, onlyMissingImg])

  useEffect(() => {
    if (isAdmin && tab === 'events') loadEvents()
  }, [isAdmin, tab, eventCityFilter])

  const notify = (msg) => {
    setBanner(msg)
    setTimeout(() => setBanner(''), 4000)
  }

  const handleAdminAuth = async (e) => {
    e.preventDefault()
    setAuthErr('')
    setAuthBusy(true)
    try {
      if (!hasAdmin) {
        await setupAdmin(authForm)
        setHasAdmin(true)
      } else {
        const logged = await login({ email: authForm.email, password: authForm.password })
        if (logged.role !== 'admin') {
          setAuthErr('Bu hesap yönetici yetkisine sahip değil.')
        }
      }
    } catch (err) {
      setAuthErr(err.message || 'Giriş başarısız.')
    } finally {
      setAuthBusy(false)
    }
  }

  const handleCreatePlace = async (e) => {
    e.preventDefault()
    try {
      await apiFetch('/api/admin/places', { method: 'POST', body: newPlace })
      notify('Gezi noktası güvenle eklendi ve yedeklendi.')
      setNewPlace(p => ({ ...p, name: '', description: '', address: '', lat: '', lng: '', image: '', story: '', visitTip: '' }))
      await Promise.all([loadPlaces(), loadCoverage(), refreshCatalog()])
    } catch (err) {
      notify(`Hata: ${err.message}`)
    }
  }

  const handleUpdatePlace = async (e) => {
    e.preventDefault()
    if (!editingPlace) return
    try {
      await apiFetch(`/api/admin/places/${editingPlace.id}`, {
        method: 'PUT',
        body: {
          name: editingPlace.name,
          district: editingPlace.district,
          category: editingPlace.category,
          description: editingPlace.description,
          address: editingPlace.address,
          image: editingPlace.image,
          openHours: editingPlace.openHours,
          verificationStatus: editingPlace.verificationStatus,
        },
      })
      notify('Gezi noktası güncellendi.')
      setEditingPlace(null)
      await Promise.all([loadPlaces(), loadCoverage()])
    } catch (err) {
      notify(`Hata: ${err.message}`)
    }
  }

  const handleVerifyPlace = async (id) => {
    try {
      await apiFetch(`/api/admin/places/${id}/verify`, { method: 'PATCH', body: { status: 'verified' } })
      notify('Kayıt doğrulandı olarak işaretlendi.')
      await Promise.all([loadPlaces(), loadCoverage()])
    } catch (err) {
      notify(`Hata: ${err.message}`)
    }
  }

  const handleCreateEvent = async (e) => {
    e.preventDefault()
    try {
      await apiFetch('/api/admin/events', { method: 'POST', body: newEvent })
      notify('Etkinlik başarıyla yayınlandı.')
      setNewEvent(ev => ({ ...ev, name: '', venueName: '', venueAddress: '', description: '', image: '', ticketUrl: '' }))
      await Promise.all([loadEvents(), loadCoverage(), refreshCatalog()])
    } catch (err) {
      notify(`Hata: ${err.message}`)
    }
  }

  const handleToggleEventStatus = async (ev) => {
    const nextStatus = ev.status === 'unpublished' ? 'active' : 'unpublished'
    try {
      await apiFetch(`/api/admin/events/${ev.id}/status`, { method: 'PATCH', body: { status: nextStatus } })
      notify(nextStatus === 'unpublished' ? 'Etkinlik yayından kaldırıldı.' : 'Etkinlik tekrar yayına alındı.')
      await Promise.all([loadEvents(), loadCoverage(), refreshCatalog()])
    } catch (err) {
      notify(`Hata: ${err.message}`)
    }
  }

  const handleSyncEvents = async () => {
    try {
      const res = await apiFetch('/api/admin/events/sync', { method: 'POST' })
      notify(res.message || `Senkronizasyon tamamlandı: +${res.added} yeni, ${res.updated} güncelleme.`)
      await Promise.all([loadEvents(), loadCoverage(), refreshCatalog()])
    } catch (err) {
      notify(`Hata: ${err.message}`)
    }
  }

  const handleCreateCity = async (e) => {
    e.preventDefault()
    try {
      await apiFetch('/api/admin/cities', { method: 'POST', body: newCity })
      notify('Yeni şehir/bölge eklendi.')
      setNewCity({ id: '', name: '', region: 'Marmara', plateCode: '', image: '', description: '' })
      await Promise.all([loadCoverage(), refreshCatalog()])
    } catch (err) {
      notify(`Hata: ${err.message}`)
    }
  }

  const filteredProvinces = useMemo(() => {
    if (!coverage?.provinces) return []
    if (covFilter === 'all') return coverage.provinces
    return coverage.provinces.filter(p => p.status === covFilter)
  }, [coverage, covFilter])

  const sortedCities = useMemo(
    () => cities.filter(c => !c.isTour).sort((a, b) => a.name.localeCompare(b.name, 'tr')),
    [cities]
  )

  return (
    <div className="h-full flex bg-[#090614] text-white overflow-hidden">
      <Sidebar active="admin" onNavigate={onNavigate} />

      <div className="flex-1 min-w-0 overflow-y-auto overscroll-contain">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-12 space-y-6">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
              GÜVENLİ İÇERİK & VERİ YÖNETİM MERKEZİ
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">Yönetim Paneli</h1>
          </div>

          {banner && (
            <div className="p-3.5 rounded-2xl bg-purple-500/20 border border-purple-400/40 text-purple-100 text-[13px] font-semibold">
              {banner}
            </div>
          )}

          {/* YETKİLENDİRME KAPISI */}
          {!isAdmin ? (
            <div className="max-w-md rounded-3xl p-6 bg-white/[0.04] border border-white/10 space-y-4">
              <div>
                <h2 className="text-lg font-extrabold">
                  {hasAdmin ? 'Yönetici Girişi' : 'İlk Yönetici Hesabını Kur'}
                </h2>
                <p className="text-[12.5px] text-white/60 mt-1">
                  {hasAdmin
                    ? 'İçerik düzenleme ve 81 il veri yönetimi için yönetici yetkili hesabınızla giriş yapın.'
                    : 'Sistemde henüz bir yönetici hesabı yok. Tek seferlik ilk yönetici hesabını şimdi oluşturabilirsiniz.'}
                </p>
              </div>
              <form onSubmit={handleAdminAuth} className="space-y-3">
                {!hasAdmin && (
                  <input
                    required
                    value={authForm.name}
                    onChange={(e) => setAuthForm(f => ({ ...f, name: e.target.value }))}
                    placeholder="Yönetici Adı"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-[13px]"
                  />
                )}
                <input
                  required
                  type="email"
                  value={authForm.email}
                  onChange={(e) => setAuthForm(f => ({ ...f, email: e.target.value }))}
                  placeholder="Yönetici E-posta"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-[13px]"
                />
                <input
                  required
                  type="password"
                  minLength={6}
                  value={authForm.password}
                  onChange={(e) => setAuthForm(f => ({ ...f, password: e.target.value }))}
                  placeholder="Şifre (en az 6 karakter)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-[13px]"
                />
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-3 rounded-xl font-bold text-[13.5px] text-white"
                  style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)' }}
                >
                  {authBusy ? 'Doğrulanıyor...' : hasAdmin ? 'Yönetici Olarak Giriş Yap' : 'Yönetici Hesabı Oluştur'}
                </button>
              </form>
              {authErr && <p className="text-[12.5px] text-red-300 font-semibold">{authErr}</p>}
              {user && user.role !== 'admin' && (
                <p className="text-[12px] text-amber-300">
                  Şu an standart kullanıcı ({user.email}) oturumu açık. Yönetici hesabıyla giriş yapabilirsiniz.
                </p>
              )}
            </div>
          ) : (
            <>
              {/* ADMIN SEKMELERİ */}
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'coverage', label: '📊 81 İl Veri Kapsamı' },
                  { id: 'places',   label: '📍 Gezi Noktaları' },
                  { id: 'events',   label: '🎟️ Etkinlikler' },
                  { id: 'cities',   label: '🏙️ Şehirler' },
                ].map(t => (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`px-4 py-2 rounded-xl text-[13px] font-bold border ${
                      tab === t.id
                        ? 'bg-purple-600 border-purple-400 text-white'
                        : 'bg-white/[0.04] border-white/10 text-white/65'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* ═══ TAB 1: 81 İL VERİ KAPSAMA RAPORU ═══ */}
              {tab === 'coverage' && coverage && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <MetricCard label="Verisi Hazır İl" value={`${coverage.summary.provincesWithPlaces} / ${coverage.summary.totalProvinces}`} />
                    <MetricCard label="Mekan Bekleyen İl" value={coverage.summary.provincesMissingPlaces} tone="amber" />
                    <MetricCard label="Toplam / Doğrulanmış Mekân" value={`${coverage.summary.totalPlaces} / ${coverage.summary.verifiedPlaces}`} />
                    <MetricCard label="Duplicate Adayı / Eksik Görsel" value={`${coverage.summary.duplicatePlaceCandidates} / ${coverage.summary.placesMissingImage}`} tone="pink" />
                  </div>

                  {coverage.duplicates?.length > 0 && (
                    <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/30 space-y-1.5">
                      <div className="text-[13px] font-bold text-amber-200">
                        ⚠️ Tespit Edilen Duplicate Mekân Adayları ({coverage.duplicates.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {coverage.duplicates.map((d, i) => (
                          <span key={i} className="text-[11.5px] px-2.5 py-1 rounded-lg bg-black/35 text-amber-100">
                            {d.cityId}: {d.name} (ID: {d.ids.join(', ')})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2 flex-wrap">
                    {[
                      { id: 'all', label: 'Tümü (81)' },
                      { id: 'strong', label: 'Güçlü (10+)' },
                      { id: 'partial', label: 'Kısmi (1–9)' },
                      { id: 'missing', label: 'Verisi Eksik (0)' },
                    ].map(f => (
                      <button
                        key={f.id}
                        onClick={() => setCovFilter(f.id)}
                        className={`px-3 py-1.5 rounded-full text-[12px] font-semibold border ${
                          covFilter === f.id ? 'bg-purple-600 border-purple-400 text-white' : 'bg-white/[0.04] border-white/10 text-white/60'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="overflow-x-auto rounded-2xl border border-white/10">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-white/[0.06] text-white/70">
                        <tr>
                          <th className="p-3">Plaka</th>
                          <th className="p-3">İl</th>
                          <th className="p-3">Bölge</th>
                          <th className="p-3">Mekân</th>
                          <th className="p-3">Aktif / Toplam Etkinlik</th>
                          <th className="p-3">Eksik Görsel</th>
                          <th className="p-3">Durum</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {filteredProvinces.map(p => (
                          <tr key={p.id} className="hover:bg-white/[0.03]">
                            <td className="p-3 font-mono font-bold text-purple-300">{p.plateCode}</td>
                            <td className="p-3 font-bold">{p.name}</td>
                            <td className="p-3 text-white/65">{p.region}</td>
                            <td className="p-3 font-bold">{p.placeCount}</td>
                            <td className="p-3">{p.activeEventCount} / {p.totalEventCount}</td>
                            <td className="p-3">{p.missingImages}</td>
                            <td className="p-3">
                              <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                                p.status === 'strong' ? 'bg-emerald-500/20 text-emerald-300' :
                                p.status === 'partial' ? 'bg-blue-500/20 text-blue-300' :
                                'bg-amber-500/20 text-amber-300'
                              }`}>
                                {p.status === 'strong' ? 'Güçlü' : p.status === 'partial' ? 'Kısmi' : 'Eksik'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ═══ TAB 2: GEZİ NOKTALARI ═══ */}
              {tab === 'places' && (
                <div className="space-y-6">
                  {/* Yeni Gezi Noktası Ekle */}
                  <form onSubmit={handleCreatePlace} className="p-5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3">
                    <h2 className="text-[15.5px] font-bold">+ Yeni Gezi Noktası Ekle</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <select value={newPlace.cityId} onChange={(e) => setNewPlace(p => ({ ...p, cityId: e.target.value }))} className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]">
                        {sortedCities.map(c => <option key={c.id} value={c.id} className="bg-[#120d26]">{c.name}</option>)}
                      </select>
                      <input value={newPlace.district} onChange={(e) => setNewPlace(p => ({ ...p, district: e.target.value }))} placeholder="İlçe" className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]" />
                      <input required value={newPlace.name} onChange={(e) => setNewPlace(p => ({ ...p, name: e.target.value }))} placeholder="Mekân Adı *" className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]" />
                      <select value={newPlace.category} onChange={(e) => setNewPlace(p => ({ ...p, category: e.target.value }))} className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]">
                        {['landmark','museum','nature','beach','viewpoint','photo','romantic','experience','park','culture','gallery','food','shopping'].map(cat => (
                          <option key={cat} value={cat} className="bg-[#120d26]">{cat}</option>
                        ))}
                      </select>
                      <input required type="number" step="any" value={newPlace.lat} onChange={(e) => setNewPlace(p => ({ ...p, lat: e.target.value }))} placeholder="Enlem (lat) *" className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]" />
                      <input required type="number" step="any" value={newPlace.lng} onChange={(e) => setNewPlace(p => ({ ...p, lng: e.target.value }))} placeholder="Boylam (lng) *" className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]" />
                      <input value={newPlace.address} onChange={(e) => setNewPlace(p => ({ ...p, address: e.target.value }))} placeholder="Açık Adres" className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px] sm:col-span-2" />
                      <input value={newPlace.image} onChange={(e) => setNewPlace(p => ({ ...p, image: e.target.value }))} placeholder="Fotoğraf URL" className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]" />
                      <textarea required rows={2} value={newPlace.description} onChange={(e) => setNewPlace(p => ({ ...p, description: e.target.value }))} placeholder="Açıklama *" className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px] sm:col-span-3" />
                    </div>
                    <div className="flex items-center justify-between">
                      <label className="inline-flex items-center gap-2 text-[12.5px]">
                        <input type="checkbox" checked={newPlace.verified} onChange={(e) => setNewPlace(p => ({ ...p, verified: e.target.checked }))} className="accent-purple-500" />
                        Doğrulanmış kayıt olarak kaydet
                      </label>
                      <button type="submit" className="px-5 py-2 rounded-xl bg-purple-600 font-bold text-[13px]">Kaydet</button>
                    </div>
                  </form>

                  {/* Mevcut Kayıtları Yönet */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <select value={placeCityFilter} onChange={(e) => setPlaceCityFilter(e.target.value)} className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/12 text-[13px]">
                        <option value="all" className="bg-[#120d26]">Tüm Şehirler</option>
                        {sortedCities.map(c => <option key={c.id} value={c.id} className="bg-[#120d26]">{c.name}</option>)}
                      </select>
                      <label className="inline-flex items-center gap-2 text-[12.5px]">
                        <input type="checkbox" checked={onlyMissingImg} onChange={(e) => setOnlyMissingImg(e.target.checked)} className="accent-purple-500" />
                        Sadece görseli eksik olanlar
                      </label>
                      <span className="text-[12px] text-white/55">{adminPlaces.length} kayıt</span>
                    </div>

                    {editingPlace && (
                      <form onSubmit={handleUpdatePlace} className="p-4 rounded-2xl bg-purple-900/25 border border-purple-400/40 space-y-2.5">
                        <div className="flex justify-between items-center">
                          <h3 className="text-[14px] font-bold">Düzenle: #{editingPlace.id} {editingPlace.name}</h3>
                          <button type="button" onClick={() => setEditingPlace(null)} className="text-[12px] text-white/60">Kapat</button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input value={editingPlace.name} onChange={(e) => setEditingPlace(p => ({ ...p, name: e.target.value }))} placeholder="Ad" className="px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-[13px]" />
                          <input value={editingPlace.district || ''} onChange={(e) => setEditingPlace(p => ({ ...p, district: e.target.value }))} placeholder="İlçe" className="px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-[13px]" />
                          <input value={editingPlace.image || ''} onChange={(e) => setEditingPlace(p => ({ ...p, image: e.target.value }))} placeholder="Fotoğraf URL" className="px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-[13px] sm:col-span-2" />
                          <textarea rows={2} value={editingPlace.description || ''} onChange={(e) => setEditingPlace(p => ({ ...p, description: e.target.value }))} className="px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-[13px] sm:col-span-2" />
                        </div>
                        <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-[12.5px]">Güncelle</button>
                      </form>
                    )}

                    <div className="space-y-2">
                      {adminPlaces.slice(0, 60).map(p => (
                        <div key={p.id} className="p-3 rounded-xl bg-white/[0.04] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="text-[13.5px] font-bold truncate">#{p.id} · {p.name}</div>
                            <div className="text-[11.5px] text-white/55">
                              {p.cityName}{p.district ? ` · ${p.district}` : ' · İlçe eksik'} · {p.category} · {p.image ? 'Görsel var' : '⚠️ Görsel yok'}
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <button onClick={() => setEditingPlace(p)} className="px-3 py-1.5 rounded-lg bg-white/10 text-[11.5px] font-semibold">Düzenle</button>
                            {p.verificationStatus !== 'verified' ? (
                              <button onClick={() => handleVerifyPlace(p.id)} className="px-3 py-1.5 rounded-lg bg-emerald-500/25 text-emerald-200 text-[11.5px] font-bold">
                                ✓ Doğrula
                              </button>
                            ) : (
                              <span className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 text-[11px] font-bold">Doğrulandı</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ═══ TAB 3: ETKİNLİKLER ═══ */}
              {tab === 'events' && (
                <div className="space-y-6">
                  {/* Harici Kaynak Senkronizasyonu */}
                  <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-[14px] font-bold">Otomatik Etkinlik Kaynağı Senkronizasyonu</div>
                      <p className="text-[12px] text-white/60 mt-0.5">{eventSystem?.note}</p>
                    </div>
                    <button onClick={handleSyncEvents} className="px-4 py-2 rounded-xl bg-purple-600 font-bold text-[12.5px]">
                      🔄 Kaynakları Şimdi Senkronize Et
                    </button>
                  </div>

                  {/* Yeni Etkinlik Formu */}
                  <form onSubmit={handleCreateEvent} className="p-5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3">
                    <h2 className="text-[15.5px] font-bold">+ Yeni Güncel Etkinlik Ekle</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <select value={newEvent.cityId} onChange={(e) => setNewEvent(ev => ({ ...ev, cityId: e.target.value }))} className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]">
                        {sortedCities.map(c => <option key={c.id} value={c.id} className="bg-[#120d26]">{c.name}</option>)}
                      </select>
                      <input required value={newEvent.name} onChange={(e) => setNewEvent(ev => ({ ...ev, name: e.target.value }))} placeholder="Etkinlik Adı *" className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]" />
                      <select value={newEvent.category} onChange={(e) => setNewEvent(ev => ({ ...ev, category: e.target.value }))} className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]">
                        {['concert','festival','workshop','exhibition','performance','comedy','sports','outdoor','cultural','university','kids','cinema','local'].map(c => (
                          <option key={c} value={c} className="bg-[#120d26]">{c}</option>
                        ))}
                      </select>
                      <input required value={newEvent.venueName} onChange={(e) => setNewEvent(ev => ({ ...ev, venueName: e.target.value }))} placeholder="Mekân Adı *" className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]" />
                      <input required type="datetime-local" value={newEvent.startsAt} onChange={(e) => setNewEvent(ev => ({ ...ev, startsAt: e.target.value }))} className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]" />
                      <input required type="datetime-local" value={newEvent.endsAt} onChange={(e) => setNewEvent(ev => ({ ...ev, endsAt: e.target.value }))} className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]" />
                      <input type="number" min={0} value={newEvent.priceFrom} onChange={(e) => setNewEvent(ev => ({ ...ev, priceFrom: e.target.value }))} placeholder="Bilet Fiyatı (TL)" className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]" />
                      <input value={newEvent.ticketUrl} onChange={(e) => setNewEvent(ev => ({ ...ev, ticketUrl: e.target.value }))} placeholder="Bilet / Rezervasyon URL" className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]" />
                      <input value={newEvent.image} onChange={(e) => setNewEvent(ev => ({ ...ev, image: e.target.value }))} placeholder="Görsel URL" className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]" />
                    </div>
                    <div className="flex items-center justify-between">
                      <label className="inline-flex items-center gap-2 text-[12.5px]">
                        <input type="checkbox" checked={newEvent.isFree} onChange={(e) => setNewEvent(ev => ({ ...ev, isFree: e.target.checked }))} className="accent-purple-500" />
                        Ücretsiz etkinlik
                      </label>
                      <button type="submit" className="px-5 py-2 rounded-xl bg-purple-600 font-bold text-[13px]">Etkinliği Yayınla</button>
                    </div>
                  </form>

                  {/* Etkinlik Listesi */}
                  <div className="space-y-2">
                    {adminEvents.slice(0, 40).map(ev => (
                      <div key={ev.id} className="p-3 rounded-xl bg-white/[0.04] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="text-[13.5px] font-bold truncate">{ev.name}</div>
                          <div className="text-[11.5px] text-white/55">
                            {ev.cityName} · {ev.venueName} · Durum: <b>{ev.status}</b>
                          </div>
                        </div>
                        <button
                          onClick={() => handleToggleEventStatus(ev)}
                          className={`px-3 py-1.5 rounded-lg text-[11.5px] font-bold ${
                            ev.status === 'unpublished'
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : 'bg-red-500/20 text-red-200'
                          }`}
                        >
                          {ev.status === 'unpublished' ? 'Yayına Al' : 'Yayından Kaldır'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ═══ TAB 4: ŞEHİRLER ═══ */}
              {tab === 'cities' && (
                <form onSubmit={handleCreateCity} className="p-5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3 max-w-2xl">
                  <h2 className="text-[15.5px] font-bold">+ Yeni Şehir / Özel Bölge Ekle</h2>
                  <p className="text-[12px] text-white/55">81 ilin tamamı sistemde zaten mevcuttur. Özel gezi bölgeleri (örn. Bodrum, Ayvalık, Fethiye) eklemek için kullanabilirsiniz.</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input required value={newCity.id} onChange={(e) => setNewCity(c => ({ ...c, id: e.target.value }))} placeholder="Slug ID (örn. bodrum) *" className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]" />
                    <input required value={newCity.name} onChange={(e) => setNewCity(c => ({ ...c, name: e.target.value }))} placeholder="Görünen Ad *" className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]" />
                    <input value={newCity.region} onChange={(e) => setNewCity(c => ({ ...c, region: e.target.value }))} placeholder="Bölge" className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]" />
                    <input value={newCity.image} onChange={(e) => setNewCity(c => ({ ...c, image: e.target.value }))} placeholder="Kapak Fotoğrafı URL" className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px]" />
                    <textarea rows={2} value={newCity.description} onChange={(e) => setNewCity(c => ({ ...c, description: e.target.value }))} placeholder="Kısa açıklama" className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 text-[13px] sm:col-span-2" />
                  </div>
                  <button type="submit" className="px-5 py-2 rounded-xl bg-purple-600 font-bold text-[13px]">Şehir Ekle</button>
                </form>
              )}

              {loading && <p className="text-[12.5px] text-white/50">Yükleniyor...</p>}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function MetricCard({ label, value, tone = 'default' }) {
  const border =
    tone === 'amber' ? 'border-amber-400/35' :
    tone === 'pink'  ? 'border-pink-400/35' :
    'border-white/10'
  return (
    <div className={`p-4 rounded-2xl bg-white/[0.04] border ${border}`}>
      <div className="text-xl font-extrabold text-white">{value}</div>
      <div className="text-[11px] text-white/55 font-semibold mt-0.5">{label}</div>
    </div>
  )
}
