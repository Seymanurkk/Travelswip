import React, { useEffect } from 'react'

/* ============================================================
   MODAL — basit, reusable centered overlay (spec)
   - Backdrop blur, click-outside-to-close, ESC ile kapanır
   ============================================================ */

export default function Modal({ open, onClose, title, description, children, maxWidth = 460 }) {
  // ESC ile kapat
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div
        style={{ ...modalStyle, maxWidth: `${maxWidth}px` }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Eğer custom children verildiyse onu render et, değilse default title+description */}
        {children ? children : (
          <>
            {title && <h2 style={titleStyle}>{title}</h2>}
            {description && <p style={descStyle}>{description}</p>}
            <button style={closeBtnStyle} onClick={onClose}>Kapat</button>
          </>
        )}
      </div>
    </div>
  )
}

/* ----------------- INLINE STYLES (spec) ----------------- */

const overlayStyle = {
  position: 'fixed',
  top: 0,
  left: 0,
  width: '100%',
  height: '100%',
  background: 'rgba(0,0,0,0.70)',
  backdropFilter: 'blur(10px)',
  WebkitBackdropFilter: 'blur(10px)',
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  zIndex: 9999,
  padding: '16px',
  animation: 'fadeIn 0.22s ease-out both',
}

const modalStyle = {
  width: '100%',
  padding: '24px',
  borderRadius: '20px',
  background: 'linear-gradient(145deg, #1a1a2e 0%, #0f0f1f 100%)',
  color: '#ffffff',
  border: '1px solid rgba(255,255,255,0.08)',
  boxShadow: '0 30px 80px -20px rgba(0,0,0,0.85), 0 0 40px rgba(255,0,255,0.30), 0 0 80px -10px rgba(168,85,247,0.40)',
  maxHeight: '88vh',
  overflowY: 'auto',
  animation: 'calIn 0.32s cubic-bezier(0.34, 1.56, 0.64, 1) both',
}

const titleStyle = {
  fontSize: '22px',
  fontWeight: 700,
  marginBottom: '12px',
  color: '#ffffff',
  letterSpacing: '-0.02em',
}

const descStyle = {
  fontSize: '14px',
  lineHeight: 1.6,
  color: 'rgba(255,255,255,0.78)',
  marginBottom: '20px',
}

const closeBtnStyle = {
  width: '100%',
  padding: '12px 20px',
  borderRadius: '12px',
  border: 'none',
  background: 'linear-gradient(90deg, #a855f7 0%, #ec4899 100%)',
  color: '#ffffff',
  fontWeight: 600,
  fontSize: '14px',
  cursor: 'pointer',
  boxShadow: '0 8px 22px -6px rgba(168,85,247,0.55)',
  transition: 'transform 0.2s ease, filter 0.2s ease',
}
