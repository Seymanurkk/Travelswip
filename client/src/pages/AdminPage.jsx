import { useEffect, useMemo, useState } from 'react'
import Sidebar from '../components/Sidebar'

const SESSION_KEY = 'tswipe.adminSessionToken'

const PLACE_CATS = ['landmark', 'museum', 'nature', 'park', 'culture', 'food', 'gallery', 'experience', 'shopping']
const EVENT_CATS = ['concert', 'festival', 'workshop', 'exhibition', 'performance', 'comedy', 'sports', 'cinema']

export default function AdminPage({ onNavigate }) {
  const [token, setToken] = useState(() => {
    try { return sessionStorage.getItem(SESSION_KEY) || '' } catch { return '' }
  })
  const [tokenInput, setTokenInput] = useState('')
  const [authed, setAuthed] = useState(false)
  const [authError, setAuthError] = useState('')
  const [usingDevToken, setUsingDevToken] = useState(false)

  const [tab, setTab] = useState('coverage') // 'coverage' | 'places' | 'events' | 'cities'
  const [coverage, setCoverage] = useState(null)
  const [cities, setCities] = useState([])
  const [places, setPlaces] = useState([])
  const [events, setEvents] = useState([])
  const [selectedCityId, setSelectedCityId] = useState('istanbul')
  const [coverageFilter, setCoverageFilter] = useState('all')
  const [placeFilterMissingImg, setPlaceFilterMissingImg] = useState(false)
  const [feedback, setFeedback] = useState('')

  // Forms
  const [cityForm, setCityForm] = useState({ id: '', name: '', description: '', image: '' })
  const [placeForm, setPlaceForm] = useState({
    cityId: 'istanbul', district: '', name: '', category: 'landmark', description: '',
    address: '', lat: '', lng: '', duration: 60, openTime: '09:00', closeTime: '18:00',
    image: '', visitTip: '', source: '', verified: true,
  })
  const [editingPlace, setEditingPlace] = useState(null)
  const [eventForm, setEventForm] = useState({
    cityId: 'istanbul', district: '', name: '', category: 'concert', description: '',
    venueName: '', venueAddress: '', startsAt: '', endsAt: '', priceFrom: 0,
    isFree: true, image: '', ticketUrl: '', source: '',
  })

  const notify = (msg) => {
    setFeedback(msg)
    setTimeout(() => setFeedback(''), 3000)
  }

  const adminFetch = async (url, opts = {}) => {
    const res = await fetch(url, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(opts.headers || {}),
      },
    })
    const data = await res.json().catch(() => ({}))
    if (res.status === 401) {
      setAuthed(false)
      try { sessionStorage.removeItem(SESSION_KEY) } catch {}
      throw new Error('Oturum süresi doldu veya anahtar geçersiz.')
    }
    if (!res.ok) throw new Error(data.error || data.message || 'İşlem başarısız')
    return data
  }

  // Verify stored token on mount
  useEffect(() => {
    if (!token) return
    fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(r => r.json().then(d => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (ok) {
          setAuthed(true)
          setUsingDevToken(Boolean(d.usingDefaultDevToken))
        } else {
          setAuthed(false)
        }
      })
      .catch(() => {})
  }, [token])

  const loadCoverageAndCities = async () => {
    try {
      const [cov, cit] = await Promise.all([
        adminFetch('/api/admin/coverage'),
        adminFetch('/api/admin/cities'),
      ])
      setCoverage(cov)
      setCities(Array.isArray(cit) ? cit.filter(c => !c.isTour) : [])
    } catch (e) {
      notify(e.message)
    }
  }

  const loadPlaces = async () => {
    try {
      const params = new URLSearchParams()
      if (selectedCityId) params.set('cityId', selectedCityId)
      if (placeFilterMissingImg) params.set('missingImage', '1')
      const data = await adminFetch(`/api/admin/places?${params.toString()}`)
      setPlaces(data.places || [])
    } catch (e) {
      notify(e.message)
    }
  }

  const loadEvents = async () => {
    try {
      const params = new URLSearchParams({ includePast: '1' })
      if (selectedCityId) params.set('cityId', selectedCityId)
      const data = await adminFetch(`/api/admin/events?${params.toString()}`)
      setEvents(data.events || [])
    } catch (e) {
      notify(e.message)
    }
  }

  useEffect(() => {
    if (!authed) return
    loadCoverageAndCities()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed])

  useEffect(() => {
    if (!authed) return
    if (tab === 'places') loadPlaces()
    if (tab === 'events') loadEvents()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed, tab, selectedCityId, placeFilterMissingImg])

  const handleLogin = async (e) => {
    e.preventDefault()
    setAuthError('')
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: tokenInput.trim() }),
      })
      const data = await res.json()
      if (!res.ok) {
        setAuthError(data.message || 'Yönetici anahtarı hatalı.')
        return
      }
      try { sessionStorage.setItem(SESSION_KEY, tokenInput.trim()) } catch {}
      setToken(tokenInput.trim())
      setAuthed(true)
      setUsingDevToken(Boolean(data.usingDefaultDevToken))
    } catch {
      setAuthError('Sunucuya bağlanılamadı.')
    }
  }

  const handleCreateCity = async (e) => {
    e.preventDefault()
    try {
      await adminFetch('/api/admin/cities', { method: 'POST', body: JSON.stringify(cityForm) })
      setCityForm({ id: '', name: '', description: '', image: '' })
      notify('Şehir eklendi ✓')
      loadCoverageAndCities()
    } catch (err) { notify(`Hata: ${err.message}`) }
  }

  const handleCreatePlace = async (e) => {
    e.preventDefault()
    try {
      await adminFetch('/api/admin/places', { method: 'POST', body: JSON.stringify(placeForm) })
      setPlaceForm(f => ({ ...f, name: '', description: '', address: '', lat: '', lng: '', image: '', visitTip: '' }))
      notify('Gezi noktası eklendi ✓')
      loadPlaces()
      loadCoverageAndCities()
    } catch (err) { notify(`Hata: ${err.message}`) }
  }

  const handleUpdatePlace = async (id, patch) => {
    try {
      await adminFetch(`/api/admin/places/${id}`, { method: 'PATCH', body: JSON.stringify(patch) })
      setEditingPlace(null)
      notify('Mekan güncellendi ✓')
      loadPlaces()
      loadCoverageAndCities()
    } catch (err) { notify(`Hata: ${err.message}`) }
  }

  const handleCreateEvent = async (e) => {
    e.preventDefault()
    try {
      await adminFetch('/api/admin/events', { method: 'POST', body: JSON.stringify(eventForm) })
      setEventForm(f => ({ ...f, name: '', description: '', venueName: '', venueAddress: '', image: '', ticketUrl: '' }))
      notify('Etkinlik eklendi ✓')
      loadEvents()
      loadCoverageAndCities()
    } catch (err) { notify(`Hata: ${err.message}`) }
  }

  const handleToggleEventPublished = async (ev) => {
    try {
      await adminFetch(`/api/admin/events/${ev.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublished: !ev.isPublished }),
      })
      notify(ev.isPublished ? 'Etkinlik yayından kaldırıldı' : 'Etkinlik yayına alındı ✓')
      loadEvents()
      loadCoverageAndCities()
    } catch (err) { notify(`Hata: ${err.message}`) }
  }

  const filteredCoverageCities = useMemo(() => {
    if (!coverage?.cities) return []
    if (coverageFilter === 'all') return coverage.cities
    return coverage.cities.filter(c => c.status === coverageFilter)
  }, [coverage, coverageFilter])

  if (!authed) {
    return (
      <div className="h-full flex bg-[#0a0617] text-white overflow-hidden">
        <Sidebar active="admin" onNavigate={onNavigate} />
        <div className="flex-1 flex items-center justify-center p-6">
          <form onSubmit={handleLogin} className="w-full max-w-md rounded-3xl p-6 bg-white/[0.04] border border-white/10 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-xl">
                🛡️
              </div>
              <div>
                <h1 className="text-lg font-bold">TravelSwipe Yönetim Paneli</h1>
                <p className="text-xs text-white/55">Yetkili erişim için yönetici anahtarını gir</p>
              </div>
            </div>

            <div>
              <label className="text-[11px] text-white/55 font-bold uppercase block mb-1.5">Yönetici Anahtarı (ADMIN_TOKEN)</label>
              <input
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="server/.env içindeki ADMIN_TOKEN"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white outline-none focus:border-purple-400"
              />
            </div>

            {authError && <p className="text-xs text-red-300">{authError}</p>}

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-purple-500 to-pink-500 text-white font-semibold text-sm"
            >
              Giriş Yap
            </button>
            <p className="text-[11px] text-white/45 leading-relaxed">
              Güvenlik notu: Üretim ortamında <code>server/.env</code> içine güçlü bir <code>ADMIN_TOKEN</code> tanımlayın.
            </p>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex bg-[#0a0617] text-white overflow-hidden">
      <Sidebar active="admin" onNavigate={onNavigate} />

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <div className="flex-shrink-0 px-5 pt-5 pb-3 border-b border-white/[0.06] flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-xl font-bold">Yönetim Paneli</h1>
            <p className="text-xs text-white/55">81 il veri kapsama, mekan/etkinlik yönetimi ve doğrulama takibi</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {usingDevToken && (
              <span className="text-[10.5px] px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200">
                ⚠️ Geliştirme anahtarı aktif (server/.env -&gt; ADMIN_TOKEN tanımla)
              </span>
            )}
            <button
              onClick={() => {
                try { sessionStorage.removeItem(SESSION_KEY) } catch {}
                setToken('')
                setAuthed(false)
              }}
              className="px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 text-xs text-white/75 hover:text-white"
            >
              Çıkış
            </button>
          </div>
        </div>

        {/* Sekmeler */}
        <div className="flex-shrink-0 px-5 py-2.5 border-b border-white/[0.06] flex gap-2 overflow-x-auto scrollbar-none">
          {[
            { id: 'coverage', label: '📊 81 İl Kapsama Raporu' },
            { id: 'places',   label: '📍 Gezi Noktaları' },
            { id: 'events',   label: '🎟️ Etkinlikler' },
            { id: 'cities',   label: '🏙️ Şehirler' },
          ].map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                tab === t.id ? 'bg-purple-500 text-white border-purple-400' : 'bg-white/[0.04] text-white/65 border-white/10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {feedback && (
          <div className="mx-5 mt-3 px-4 py-2 rounded-xl bg-purple-500/20 border border-purple-400/40 text-xs text-purple-100">
            {feedback}
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 space-y-6">
          {/* TAB 1: COVERAGE */}
          {tab === 'coverage' && coverage && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Metric label="Kapsanan İl" value={`${coverage.summary.coveredDestinations} / ${coverage.summary.totalDestinations}`} sub={`%${coverage.summary.coveragePercent} kapsama`} />
                <Metric label="Eksik İl" value={coverage.summary.missingDestinations} sub="Mekan eklenmeli" />
                <Metric label="Mekanlar / Görselsiz" value={`${coverage.summary.totalPlaces} / ${coverage.summary.placesMissingImage}`} sub={`${coverage.summary.placesVerified} doğrulanmış`} />
                <Metric label="Aktif / Arşiv Etkinlik" value={`${coverage.summary.activeEvents} / ${coverage.summary.archivedEvents}`} sub={`Toplam ${coverage.summary.totalEvents}`} />
              </div>

              <div className="flex gap-2 flex-wrap">
                {[
                  { id: 'all', label: 'Tümü' },
                  { id: 'missing', label: `Veri Yok (${coverage.summary.missingDestinations})` },
                  { id: 'partial', label: 'Kısmi (<10)' },
                  { id: 'good', label: 'İyi (10+)' },
                ].map(f => (
                  <button
                    key={f.id}
                    onClick={() => setCoverageFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                      coverageFilter === f.id ? 'bg-purple-500 text-white border-purple-400' : 'bg-white/[0.04] text-white/65 border-white/10'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="rounded-2xl border border-white/10 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-white/[0.04] text-white/60">
                    <tr>
                      <th className="p-3">Şehir</th>
                      <th className="p-3">Mekan</th>
                      <th className="p-3">Etkinlik (Aktif/Top.)</th>
                      <th className="p-3">Görselsiz</th>
                      <th className="p-3">Doğrulama Bekleyen</th>
                      <th className="p-3">Durum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {filteredCoverageCities.map(row => (
                      <tr key={row.id} className="hover:bg-white/[0.02]">
                        <td className="p-3 font-semibold text-white">{row.name}</td>
                        <td className="p-3">{row.placeCount}</td>
                        <td className="p-3">{row.activeEventCount} / {row.totalEventCount}</td>
                        <td className="p-3">{row.missingImages}</td>
                        <td className="p-3">{row.unverifiedPlaces}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            row.status === 'good' ? 'bg-emerald-500/20 text-emerald-300' :
                            row.status === 'partial' ? 'bg-amber-500/20 text-amber-200' :
                            'bg-red-500/20 text-red-300'
                          }`}>
                            {row.status === 'good' ? 'Hazır' : row.status === 'partial' ? 'Kısmi' : 'Eksik'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* TAB 2: PLACES */}
          {tab === 'places' && (
            <div className="space-y-6">
              <form onSubmit={handleCreatePlace} className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3">
                <h2 className="text-sm font-bold">+ Yeni Gezi Noktası Ekle</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select value={placeForm.cityId} onChange={e => setPlaceForm({ ...placeForm, cityId: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-[#131026] border border-white/10 text-xs">
                    {cities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <input required placeholder="Yer adı *" value={placeForm.name} onChange={e => setPlaceForm({ ...placeForm, name: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <input placeholder="İlçe" value={placeForm.district} onChange={e => setPlaceForm({ ...placeForm, district: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <select value={placeForm.category} onChange={e => setPlaceForm({ ...placeForm, category: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-[#131026] border border-white/10 text-xs">
                    {PLACE_CATS.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <input required type="number" step="any" placeholder="Enlem (lat) *" value={placeForm.lat} onChange={e => setPlaceForm({ ...placeForm, lat: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <input required type="number" step="any" placeholder="Boylam (lng) *" value={placeForm.lng} onChange={e => setPlaceForm({ ...placeForm, lng: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <input placeholder="Fotoğraf URL" value={placeForm.image} onChange={e => setPlaceForm({ ...placeForm, image: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs sm:col-span-2" />
                  <input placeholder="Veri kaynağı (örn. Resmi Müze)" value={placeForm.source} onChange={e => setPlaceForm({ ...placeForm, source: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <input placeholder="Açık adres" value={placeForm.address} onChange={e => setPlaceForm({ ...placeForm, address: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs sm:col-span-3" />
                  <textarea placeholder="Açıklama" value={placeForm.description} onChange={e => setPlaceForm({ ...placeForm, description: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs sm:col-span-3" rows={2} />
                </div>
                <button type="submit" className="px-4 py-2 rounded-xl bg-purple-500 text-xs font-semibold text-white">
                  Mekanı Kaydet
                </button>
              </form>

              <div className="flex items-center gap-2.5 flex-wrap">
                <select value={selectedCityId} onChange={e => setSelectedCityId(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#131026] border border-white/10 text-xs">
                  <option value="">Tüm Şehirler</option>
                  {cities.map(c => <option key={c.id} value={c.id}>{c.name} ({c.placeCount})</option>)}
                </select>
                <label className="text-xs text-white/70 flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={placeFilterMissingImg} onChange={e => setPlaceFilterMissingImg(e.target.checked)} />
                  Sadece görseli eksik olanlar
                </label>
                <span className="text-xs text-white/45 ml-auto">{places.length} kayıt</span>
              </div>

              <div className="space-y-2">
                {places.slice(0, 60).map(p => (
                  <div key={p.id} className="rounded-2xl p-3 bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm">{p.name}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10">{p.cityName}</span>
                        {!p.image && <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-300">Görsel Yok</span>}
                        <span className={`text-[10px] px-2 py-0.5 rounded-full ${p.verificationStatus === 'verified' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-200'}`}>
                          {p.verificationStatus === 'verified' ? 'Doğrulanmış' : 'Doğrulanmamış'}
                        </span>
                      </div>
                      <p className="text-[11px] text-white/50 truncate mt-0.5">{p.address || 'Adres eksik'}</p>
                    </div>
                    <div className="flex gap-2 flex-shrink-0">
                      <button
                        onClick={() => handleUpdatePlace(p.id, { verified: p.verificationStatus !== 'verified' })}
                        className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-[11px] font-semibold"
                      >
                        {p.verificationStatus === 'verified' ? 'Doğrulamayı Kaldır' : '✓ Doğrula'}
                      </button>
                      <button
                        onClick={() => setEditingPlace(p)}
                        className="px-3 py-1.5 rounded-xl bg-purple-500/20 border border-purple-400/30 text-purple-200 text-[11px] font-semibold"
                      >
                        Düzenle
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: EVENTS */}
          {tab === 'events' && (
            <div className="space-y-6">
              <form onSubmit={handleCreateEvent} className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3">
                <h2 className="text-sm font-bold">+ Yeni Güncel Etkinlik Ekle</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select value={eventForm.cityId} onChange={e => setEventForm({ ...eventForm, cityId: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-[#131026] border border-white/10 text-xs">
                    {cities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <input required placeholder="Etkinlik adı *" value={eventForm.name} onChange={e => setEventForm({ ...eventForm, name: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <select value={eventForm.category} onChange={e => setEventForm({ ...eventForm, category: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-[#131026] border border-white/10 text-xs">
                    {EVENT_CATS.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <input required type="datetime-local" value={eventForm.startsAt} onChange={e => setEventForm({ ...eventForm, startsAt: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <input required type="datetime-local" value={eventForm.endsAt} onChange={e => setEventForm({ ...eventForm, endsAt: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <input placeholder="Mekan adı" value={eventForm.venueName} onChange={e => setEventForm({ ...eventForm, venueName: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <input type="number" min="0" placeholder="Bilet fiyatı (0 = Ücretsiz)" value={eventForm.priceFrom}
                    onChange={e => setEventForm({ ...eventForm, priceFrom: Number(e.target.value), isFree: Number(e.target.value) === 0 })}
                    className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <input placeholder="Bilet / Rezervasyon URL" value={eventForm.ticketUrl} onChange={e => setEventForm({ ...eventForm, ticketUrl: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                  <input placeholder="Kaynak (örn. Belediye Takvimi)" value={eventForm.source} onChange={e => setEventForm({ ...eventForm, source: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
                </div>
                <button type="submit" className="px-4 py-2 rounded-xl bg-purple-500 text-xs font-semibold text-white">
                  Etkinliği Yayınla
                </button>
              </form>

              <div className="space-y-2">
                {events.slice(0, 50).map(ev => (
                  <div key={ev.id} className="rounded-2xl p-3 bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm truncate">{ev.name}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10">{ev.cityName}</span>
                        {ev.isPast && <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200">Geçmiş</span>}
                        {!ev.isPublished && <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-300">Yayından Kaldırıldı</span>}
                      </div>
                      <p className="text-[11px] text-white/50 mt-0.5">
                        {new Date(ev.startsAt).toLocaleString('tr-TR')} · {ev.venueName}
                      </p>
                    </div>
                    <button
                      onClick={() => handleToggleEventPublished(ev)}
                      className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-[11px] font-semibold flex-shrink-0"
                    >
                      {ev.isPublished ? 'Yayından Kaldır' : 'Yayına Al'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: CITIES */}
          {tab === 'cities' && (
            <form onSubmit={handleCreateCity} className="max-w-lg rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3">
              <h2 className="text-sm font-bold">+ Yeni Şehir / Destinasyon Ekle</h2>
              <input required placeholder="Benzersiz ID (örn. bodrum)" value={cityForm.id} onChange={e => setCityForm({ ...cityForm, id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
              <input required placeholder="Şehir Adı *" value={cityForm.name} onChange={e => setCityForm({ ...cityForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
              <input placeholder="Kısa Açıklama" value={cityForm.description} onChange={e => setCityForm({ ...cityForm, description: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
              <input placeholder="Kapak Fotoğrafı URL" value={cityForm.image} onChange={e => setCityForm({ ...cityForm, image: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs" />
              <button type="submit" className="px-4 py-2 rounded-xl bg-purple-500 text-xs font-semibold text-white">
                Şehir Ekle
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Mekan Düzenleme Modal */}
      {editingPlace && (
        <div className="fixed inset-0 z-[5000] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setEditingPlace(null)}>
          <div className="w-full max-w-md rounded-3xl p-5 bg-[#0f1729] border border-white/10 space-y-3" onClick={e => e.stopPropagation()}>
            <h3 className="font-bold text-base">Düzenle: {editingPlace.name}</h3>
            <input
              placeholder="Fotoğraf URL"
              value={editingPlace.image || ''}
              onChange={e => setEditingPlace({ ...editingPlace, image: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs"
            />
            <input
              placeholder="İlçe"
              value={editingPlace.district || ''}
              onChange={e => setEditingPlace({ ...editingPlace, district: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs"
            />
            <input
              placeholder="Veri kaynağı"
              value={editingPlace.source || ''}
              onChange={e => setEditingPlace({ ...editingPlace, source: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs"
            />
            <textarea
              placeholder="Açıklama"
              value={editingPlace.description || ''}
              onChange={e => setEditingPlace({ ...editingPlace, description: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs"
              rows={3}
            />
            <div className="flex gap-2 justify-end pt-2">
              <button onClick={() => setEditingPlace(null)} className="px-4 py-2 rounded-xl bg-white/10 text-xs">İptal</button>
              <button
                onClick={() => handleUpdatePlace(editingPlace.id, {
                  image: editingPlace.image,
                  district: editingPlace.district,
                  source: editingPlace.source,
                  description: editingPlace.description,
                  verified: true,
                })}
                className="px-4 py-2 rounded-xl bg-purple-500 text-xs font-semibold text-white"
              >
                Kaydet ve Doğrula
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Metric({ label, value, sub }) {
  return (
    <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10">
      <p className="text-[11px] text-white/50">{label}</p>
      <p className="text-2xl font-bold text-white mt-1">{value}</p>
      {sub && <p className="text-[10.5px] text-purple-300 mt-0.5">{sub}</p>}
    </div>
  )
}
