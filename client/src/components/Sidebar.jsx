/* ============================================================
   SIDEBAR — sol navigasyon paneli (desktop lg+)
   ============================================================ */

const NAV_ICONS = {
  compass:  'M12 2a10 10 0 100 20 10 10 0 000-20zM16.24 7.76L14.12 14.12 7.76 16.24 9.88 9.88l6.36-2.12z',
  bookmark: 'M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z',
  ticket:   'M2 9V7a2 2 0 012-2h16a2 2 0 012 2v2a3 3 0 100 6v2a2 2 0 01-2 2H4a2 2 0 01-2-2v-2a3 3 0 100-6zM13 5v14',
  map:      'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7',
  user:     'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z',
  shield:   'M12 2l8 4v6c0 5-3.5 9-8 10-4.5-1-8-5-8-10V6l8-4z',
}

const ITEMS = [
  { key: 'discover', label: 'Keşfet',      icon: 'compass'  },
  { key: 'cities',   label: '81 İl',       icon: 'map'      },
  { key: 'routes',   label: 'Rotalarım',   icon: 'bookmark' },
  { key: 'events',   label: 'Etkinlikler', icon: 'ticket'   },
  { key: 'profile',  label: 'Profil',      icon: 'user'     },
  { key: 'admin',    label: 'Yönetim',     icon: 'shield'   },
]

export default function Sidebar({ active = 'discover', onNavigate, eventCount = null }) {
  return (
    <aside
      className="hidden lg:flex flex-col w-[240px] flex-shrink-0 px-4 py-5 border-r border-white/[0.06] relative z-10"
      style={{ background: '#0a0615' }}
    >
      {/* LOGO */}
      <button
        onClick={() => onNavigate?.('discover')}
        className="flex items-center gap-2 px-2 mb-7 text-left hover:opacity-90 transition"
      >
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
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
        <span className="text-[17px] font-bold tracking-tight">
          <span className="text-white">Travel</span><span className="text-purple-400">Swipe</span>
        </span>
      </button>

      {/* MENU */}
      <nav className="flex flex-col gap-1.5">
        {ITEMS.map((item) => {
          const isActive = active === item.key
          return (
            <button
              key={item.key}
              onClick={() => onNavigate?.(item.key)}
              className="menu-item flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] font-semibold transition-all duration-200 text-left hover:text-white hover:bg-white/[0.04]"
              style={isActive ? {
                background: 'linear-gradient(90deg, #7c3aed 0%, #ec4899 100%)',
                color: '#fff',
                boxShadow: '0 8px 22px -6px rgba(124,58,237,0.55), inset 0 1px 0 rgba(255,255,255,0.18)',
              } : {
                color: 'rgba(255,255,255,0.68)',
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={NAV_ICONS[item.icon]} />
              </svg>
              {item.label}
            </button>
          )
        })}
      </nav>

      <div className="flex-1" />

      {/* CTA KARTI */}
      <div
        className="relative rounded-2xl p-4 overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)',
          boxShadow: '0 16px 36px -10px rgba(236,72,153,0.45)',
        }}
      >
        <div className="relative">
          <div className="text-[18px] mb-1">🗺️</div>
          <p className="text-white font-bold text-[13px] leading-tight">Akıllı Rota Planla</p>
          <p className="text-white/85 text-[10.5px] mt-1 leading-snug">
            {eventCount != null ? `${eventCount} kayıtlı etkinlik ve 81 il rehberi` : '81 il rehberi ve Google Maps rotaları'}
          </p>
          <button
            onClick={() => onNavigate?.('cities')}
            className="mt-3 w-full py-2 rounded-xl text-[12px] font-bold text-purple-700 bg-white active:scale-95 hover:scale-[1.02] transition"
          >
            Şehir Seç →
          </button>
        </div>
      </div>
    </aside>
  )
}
