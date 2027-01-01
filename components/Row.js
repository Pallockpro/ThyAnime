'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import AnimeCard from './AnimeCard'

/** A titled horizontal strip of poster cards with scroll arrows in the header (touch users just swipe). */
export default function Row({ title, items = [], hrefFor, subFor, icon, header, children, ranked = false, className = '' }) {
  const ref = useRef(null)
  const [canL, setCanL] = useState(false)
  const [canR, setCanR] = useState(false)

  const measure = useCallback(() => {
    const el = ref.current
    if (!el) return
    setCanL(el.scrollLeft > 4)
    setCanR(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    measure()
    el.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    return () => { el.removeEventListener('scroll', measure); window.removeEventListener('resize', measure) }
  }, [measure, items, title])

  if (!items?.length && !header) return null
  const scroll = (d) => ref.current && ref.current.scrollBy({ left: d * ref.current.clientWidth * 0.85, behavior: 'smooth' })
  const arrow = 'flex h-8 modern:h-10 modern:w-10 modern:rounded-md modern:bg-transparent modern:border-none w-8 items-center justify-center rounded-md border border-white/[.07] bg-white/[.04] text-zinc-300 transition hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-30'

  return (
    <section className={className} aria-label={header ? title : undefined}>
      <div className="mb-3 flex items-center justify-between gap-2 sm:gap-4">
        {header || <h2 className="sec-title">{icon || <ChevronRight size={18} />}{title}</h2>}
        {canL || canR ? (
          <div className="hidden shrink-0 gap-2 sm:flex modern:gap-0">
            <button type="button" onClick={() => scroll(-1)} disabled={!canL} aria-label="Scroll left" className={arrow}><ChevronLeft size={17} className="modern:h-5 modern:w-5" /></button>
            <button type="button" onClick={() => scroll(1)} disabled={!canR} aria-label="Scroll right" className={arrow}><ChevronRight size={17} className="modern:h-5 modern:w-5" /></button>
          </div>
        ) : null}
      </div>
      {children}
      <div key={title} ref={ref} className="poster-rail no-scrollbar -mt-1 flex snap-x gap-3 overflow-x-auto overflow-y-hidden pb-1 pt-1">
        {items.map((a, i) => (
          <div key={(a.id || a.malId) + '-' + i} className="w-[132px] shrink-0 snap-start sm:w-[156px]">
            <AnimeCard a={a} i={i} rank={ranked ? i + 1 : undefined} href={hrefFor ? hrefFor(a) : undefined} sub={subFor ? subFor(a) : undefined} />
          </div>
        ))}
      </div>
    </section>
  )
}
