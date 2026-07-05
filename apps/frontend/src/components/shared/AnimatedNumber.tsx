'use client'
import { useEffect, useRef, useState } from 'react'
import { animate, useReducedMotion } from 'framer-motion'

// Counts up/down between the previous and next value on change instead of a flat replace, so a
// live socket-driven stat update (or a first real fetch replacing a loading placeholder) reads
// as "something happened" rather than a silent flicker. Respects prefers-reduced-motion, same
// bar as the rest of this project's a11y work.
export default function AnimatedNumber({ value, decimals = 0, suffix = '' }: { value: number; decimals?: number; suffix?: string }) {
  const [display, setDisplay] = useState(value)
  const prevValue = useRef(value)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    if (reduceMotion) {
      setDisplay(value)
      prevValue.current = value
      return
    }
    const controls = animate(prevValue.current, value, {
      duration: 0.8,
      ease: 'easeOut',
      onUpdate: v => setDisplay(v)
    })
    prevValue.current = value
    return () => controls.stop()
  }, [value, reduceMotion])

  return <span>{display.toFixed(decimals)}{suffix}</span>
}
