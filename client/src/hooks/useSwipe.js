import { useState, useRef, useCallback, useEffect } from 'react'

const SWIPE_THRESHOLD = 100
const VELOCITY_THRESHOLD = 0.6

export default function useSwipe(onSwipeLeft, onSwipeRight) {
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)

  const startPos = useRef({ x: 0, y: 0, t: 0 })
  const offsetRef = useRef({ x: 0, y: 0 })
  const draggingRef = useRef(false)

  const setOffsetSafe = useCallback((next) => {
    offsetRef.current = next
    setOffset(next)
  }, [])

  const handleStart = useCallback((x, y) => {
    draggingRef.current = true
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

  const onTouchStart = useCallback((e) => {
    if (isInteractive(e.target)) return
    const t = e.touches[0]
    handleStart(t.clientX, t.clientY)
  }, [handleStart])

  const onTouchMove = useCallback((e) => {
    if (!draggingRef.current) return
    if (e.cancelable) e.preventDefault()
    const t = e.touches[0]
    handleMove(t.clientX, t.clientY)
  }, [handleMove])

  const onTouchEnd = useCallback(() => handleEnd(false), [handleEnd])
  const onTouchCancel = useCallback(() => handleEnd(true), [handleEnd])

  const onPointerDown = useCallback((e) => {
    if (isInteractive(e.target)) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    handleStart(e.clientX, e.clientY)
  }, [handleStart])

  const onPointerMove = useCallback((e) => handleMove(e.clientX, e.clientY), [handleMove])
  const onPointerUp = useCallback(() => handleEnd(false), [handleEnd])
  const onPointerCancel = useCallback(() => handleEnd(true), [handleEnd])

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
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onTouchCancel,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
    },
  }
}
