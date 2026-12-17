import { useApp } from '../context/AppContext'

/* ============================================================
   SIDEBAR — Masaüstü (lg+) sol navigasyon paneli
   Tüm ana modüller aktif ve canlı sayaçlarla bağlı
   ============================================================ */

const NAV_ICONS = {
  compass:  'M12 2a10 10 0 100 20 10 10 0 000-20zM16.24 7.76L14.12 14.12 7.76 16.24 9.88 9.88l6.36-2.12z',
  map:      'M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4zm7-4v16m8-12v16',
  search:   'M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z',
  bookmark: 'M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z',
  ticket:   'M2 9V7a2 2 0 012-2h16a2 2 0 012 2v2a3 3 0 100 6v2a2 2 0 01-2 2H4a2 2 0 01-2-2v-2a3 3 0 100-6zM13 5v14',
  user:     'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z',
  shield:   'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
}

export default function Sidebar({ active = 'discover', onNavigate }) {
  const { user, isAdmin, eventMeta, savedRoutes, cities } = useApp()

  const provinceReadyCount = cities.filter(c => c.isProvince && c.placeCount > 0).length

  const items = [
    { key: 'discover', label: 'Keşfet',          icon: 'compass' },
    { key: 'cities',   label: '81 İl Rehberi',   icon: 'map',      badge: `${provinceReadyCount}/81` },
    { key: 'search',   label: 'Arama & Yakınım', icon: 'search' },
    { key: 'routes',   label: 'Rotalarım',       icon: 'bookmark', badge: savedRoutes.length || null },
    { key: 'events',   label: 'Etkinlikler',     icon: 'ticket',   badge: eventMeta.active || null },
    { key: 'profile',  label: user ? user.name.split(' ')[0] : 'Profil', icon: 'user' },
    { key: 'admin',    label: isAdmin ? 'Yönetim Paneli' : 'Admin', icon: 'shield' },
  ]

  return (
    <aside
      className="hidden lg:flex flex-col w-[248px] flex-shrink-0 px-4 py-5 border-r border-white/[0.06] relative z-20"
      style={{ background: '#090614' }}
    >
      {/* LOGO */}
      <button
        onClick={() => onNavigate?.('discover')}
        className="flex items-center gap-2.5 px-2 mb-7 text-left group"
      >
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105"
          style={{
            background: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)',
            boxShadow: '0 6px 18px -4px rgba(124,58,237,0.55), inset 0 1px 0 rgba(255,255,255,0.20)',
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <path d="M16.24 7.76L14.12 14.12 7.76 16.24 9.88 9.88l6.36-2.12z" />
          </svg>
        </div>
        <div>
          <div className="text-[17px] font-extrabold tracking-tight leading-none">
            <span className="text-white">Travel</span><span className="text-purple-400">Swipe</span>
          </div>
          <div className="text-[10px] text-white/45 font-medium mt-0.5 tracking-wide">TÜRKİYE KEŞİF</div>
        </div>
      </button>

      {/* MENU */}
      <nav className="flex flex-col gap-1">
        {items.map((item) => {
          const isActive = active === item.key
          return (
            <button
              key={item.key}
              onClick={() => onNavigate?.(item.key)}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] font-semibold transition-all duration-200 text-left"
              style={isActive ? {
                background: 'linear-gradient(90deg, #7c3aed 0%, #ec4899 100%)',
                color: '#fff',
                boxShadow: '0 0 20px rgba(236,72,153,0.35), 0 8px 20px -6px rgba(124,58,237,0.5)',
              } : {
                background: 'transparent',
                color: 'rgba(255,255,255,0.68)',
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={NAV_ICONS[item.icon]} />
              </svg>
              <span className="flex-1 truncate">{item.label}</span>
              {item.badge !== null && item.badge !== undefined && (
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                  isActive ? 'bg-white/20 text-white' : 'bg-white/[0.07] text-white/60'
                }`}>
                  {item.badge}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      {/* Hızlı Swipe CTA */}
      <button
        onClick={() => onNavigate?.('fab')}
        className="mt-5 w-full py-2.5 px-3 rounded-xl text-[13px] font-bold text-white flex items-center justify-center gap-2 transition hover:brightness-110 active:scale-95"
        style={{
          background: 'linear-gradient(135deg, rgba(124,58,237,0.28) 0%, rgba(236,72,153,0.28) 100%)',
          border: '1px solid rgba(168,85,247,0.45)',
        }}
      >
        <span>✨</span>
        <span>Swipe ile Rota Kur</span>
      </button>

      <div className="flex-1" />

      {/* ALT BİLGİ KARTI */}
      <div
        className="relative rounded-2xl p-4 overflow-hidden border border-white/10"
        style={{
          background: 'linear-gradient(135deg, rgba(124,58,237,0.35) 0%, rgba(236,72,153,0.28) 100%)',
        }}
      >
        <div className="text-[11px] font-bold uppercase tracking-wider text-purple-200">Etkinlik & Keşif</div>
        <p className="text-white font-bold text-[13px] mt-1 leading-snug">
          {eventMeta.active > 0
            ? `${eventMeta.active} aktif etkinlik seni bekliyor`
            : `${eventMeta.total || 0} arşiv etkinliği & 81 il rehberi`}
        </p>
        <button
          onClick={() => onNavigate?.('events')}
          className="mt-3 w-full py-2 rounded-xl text-[12px] font-bold text-purple-900 bg-white active:scale-95 hover:bg-purple-50 transition"
        >
          Etkinliklere Göz At →
        </button>
      </div>
    </aside>
  )
}
