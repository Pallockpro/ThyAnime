'use client'
import { useEffect, useRef } from 'react'
import { EYES, MARKS, VISOR } from '../lib/logo-data'

/** Lets the Modern mark look toward the pointer (only while it's on screen). */
function useGaze(ref) {
  useEffect(() => {
    const el = ref.current
    if (!el || !matchMedia('(pointer: fine)').matches) return
    let frame = 0
    const look = (e) => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const r = el.getBoundingClientRect()
        if (!r.width || r.bottom < 0 || r.top > innerHeight) return
        const x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2)
        const far = Math.max(1, Math.hypot(x, y)), pull = Math.min(1, far / 140)
        el.style.setProperty('--look-x', ((x / far) * 4 * pull).toFixed(2) + 'px')
        el.style.setProperty('--look-y', ((y / far) * 2.5 * pull).toFixed(2) + 'px')
      })
    }
    window.addEventListener('pointermove', look, { passive: true })
    return () => { window.removeEventListener('pointermove', look); cancelAnimationFrame(frame) }
  }, [ref])
}

export default function Logo({ size = 28, className = '', title }) {
  const svg = useRef(null)
  useGaze(svg)
  return (
    <svg ref={svg} width={size} height={size} viewBox="0 0 64 64" className={className}
      role={title ? 'img' : undefined} aria-label={title} aria-hidden={!title} focusable="false">
      <g className="modern:hidden">
        <path d={MARKS.classic.body} className="fill-blossom-500" />
        <path d={MARKS.classic.detail} fillRule="evenodd" className="fill-on-accent" />
      </g>
      <g className="hidden modern:block">
        <path d={MARKS.modern.body} className="fill-blossom-500" />
        <path d={VISOR} className="fill-on-accent" />
        <g className="mark-gaze">{EYES.map((d) => <path key={d} d={d} className="mark-eye fill-blossom-500" />)}</g>
      </g>
    </svg>
  )
}

export function Wordmark({ size = 30, className = '' }) {
  return (
    <span className={'flex items-center gap-2 ' + className}>
      <Logo size={size} className="modern:h-9 modern:w-9 modern:max-sm:h-7 modern:max-sm:w-7" />
      <span className="text-[1.2rem] font-extrabold tracking-tight brand-name">Thy<span className="text-blossom-400">Anime</span></span>
    </span>
  )
}
