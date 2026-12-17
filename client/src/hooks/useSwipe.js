import { useState, useRef, useCallback, useEffect } from 'react'

const SWIPE_THRESHOLD = 100
const VELOCITY_THRESHOLD = 0.55

/**
 * Unified Pointer Events swipe hook.
 * Avoids double-firing touch+pointer listeners and passive preventDefault warnings.
 */
export default function useSwipe(onSwipeLeft, onSwipeRight) {
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)

  const startPos = useRef({ x: 0, y: 0, t: 0 })
  const offsetRef = useRef({ x: 0, y: 0 })
  const draggingRef = useRef(false)
  const activePointerId = useRef(null)

  const setOffsetSafe = useCallback((next) => {
    offsetRef.current = next
    setOffset(next)
  }, [])

  const handleStart = useCallback((x, y, pointerId) => {
    draggingRef.current = true
    activePointerId.current = pointerId
    setIsDragging(true)
    startPos.current = { x, y, t: performance.now() }
  }, [])

  const handleMove = useCallback((x, y) => {
    if (!draggingRef.current) return
    setOffsetSafe({ x: x - startPos.current.x, y: y - startPos.current.y })
  }, [setOffsetSafe])

  const handleEnd = useCallback((cancelled = false) => {
    if (!draggingRef.current) return
    draggingRef.current = false
    activePointerId.current = null
    setIsDragging(false)

    const { x } = offsetRef.current
    const dt = Math.max(1, performance.now() - startPos.current.t)
    const vx = x / dt

    if (!cancelled && (x > SWIPE_THRESHOLD || vx > VELOCITY_THRESHOLD)) onSwipeRight?.()
    else if (!cancelled && (x < -SWIPE_THRESHOLD || vx < -VELOCITY_THRESHOLD)) onSwipeLeft?.()

    setOffsetSafe({ x: 0, y: 0 })
  }, [onSwipeLeft, onSwipeRight, setOffsetSafe])

  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return
      if (e.key === 'ArrowRight') onSwipeRight?.()
      else if (e.key === 'ArrowLeft') onSwipeLeft?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onSwipeLeft, onSwipeRight])

  const isInteractive = (target) => {
    if (!target || typeof target.closest !== 'function') return false
    return !!target.closest('button, a, input, select, textarea, [role="button"]')
  }

  const onPointerDown = useCallback((e) => {
    if (e.button && e.button !== 0) return
    if (isInteractive(e.target)) return
    if (activePointerId.current !== null) return
    try { e.currentTarget.setPointerCapture?.(e.pointerId) } catch {}
    handleStart(e.clientX, e.clientY, e.pointerId)
  }, [handleStart])

  const onPointerMove = useCallback((e) => {
    if (activePointerId.current !== e.pointerId) return
    handleMove(e.clientX, e.clientY)
  }, [handleMove])

  const onPointerUp = useCallback((e) => {
    if (activePointerId.current !== e.pointerId) return
    try { e.currentTarget.releasePointerCapture?.(e.pointerId) } catch {}
    handleEnd(false)
  }, [handleEnd])

  const onPointerCancel = useCallback((e) => {
    if (activePointerId.current !== e.pointerId) return
    handleEnd(true)
  }, [handleEnd])

  const rotation = offset.x * 0.08
  const opacity = Math.max(0.4, 1 - Math.abs(offset.x) / 400)

  const cardStyle = {
    transform: `translate3d(${offset.x}px, ${offset.y * 0.25}px, 0) rotate(${rotation}deg)`,
    transition: isDragging
      ? 'none'
      : 'transform 0.42s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.3s ease-out, box-shadow 0.3s ease',
    opacity,
    cursor: isDragging ? 'grabbing' : 'grab',
    touchAction: 'pan-y',
    willChange: 'transform, opacity',
  }

  const swipeDirection =
    offset.x > SWIPE_THRESHOLD ? 'right' : offset.x < -SWIPE_THRESHOLD ? 'left' : null

  return {
    cardStyle,
    swipeDirection,
    offset,
    isDragging,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
    },
  }
}
