'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, History, Play } from 'lucide-react'
import { watchHref } from '../lib/api'

/** "just now", "5m ago", "3h ago", "2d ago", or a short date. */
function ago(t) {
  if (!t) return ''
  const s = Math.max(0, (Date.now() - t) / 1000)
  if (s < 60) return 'Just now'
  if (s < 3600) return Math.floor(s / 60) + 'm ago'
  if (s < 86400) return Math.floor(s / 3600) + 'h ago'
  if (s < 86400 * 7) return Math.floor(s / 86400) + 'd ago'
  return new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' })
}

function ContinueCard({ h, i }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(i, 6) * 0.03, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="w-[272px] shrink-0 snap-start sm:w-[300px] modern:sm:w-[340px]">
      <Link href={watchHref(h.id, h.ep, h.lang, h.mal)}
        className="group relative flex h-[104px] overflow-hidden rounded-lg modern:h-[108px] modern:rounded-md modern:bg-panel ring-1 ring-white/[.07] transition hover:ring-blossom-500/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blossom-500">
        {/* blurred cover as the card background */}
        {h.cover ? <img src={h.cover} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full scale-150 object-cover opacity-30 blur-2xl modern:hidden" /> : null}
        <span className="absolute inset-0 bg-panel/70" />
        <span className="relative h-full w-[70px] modern:w-[78px] shrink-0 overflow-hidden">
          {h.cover ? (
            <img src={h.cover} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
          ) : <span className="flex h-full w-full items-center justify-center bg-plum text-2xl font-bold text-blossom-400">{h.title?.[0]}</span>}
        </span>
        <span className="relative flex min-w-0 flex-1 flex-col justify-between p-3">
          <span className="line-clamp-2 text-[13px] modern:text-sm font-semibold leading-snug text-zinc-100 transition-colors group-hover:text-blossom-400">{h.title}</span>
          <span className="flex items-end justify-between gap-2">
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                EP {h.ep}
                <span className="rounded bg-white/10 px-1 py-px text-[10px] font-bold uppercase tracking-wide text-zinc-300">{h.lang === 'dub' ? 'Dub' : 'Sub'}</span>
              </span>
              <span className="mt-0.5 block text-[11px] text-zinc-500">{ago(h.at)}</span>
            </span>
            <span className="flex h-8 w-8 modern:h-9 modern:w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-inset ring-white/10 transition group-hover:bg-blossom-500 group-hover:text-on-accent group-hover:ring-blossom-500">
              <Play size={13} className="modern:h-4 modern:w-4 ml-0.5 fill-current" />
            </span>
          </span>
        </span>
        {/* how far into the episode you are (saved by the Yozora player) */}
        {h.t > 0 && h.d > 0 ? (
          <span className="absolute inset-x-0 bottom-0 h-[3px] bg-white/10" aria-hidden="true">
            <span className="block h-full bg-blossom-500" style={{ width: Math.min(100, (h.t / h.d) * 100) + '%' }} />
          </span>
        ) : null}
      </Link>
    </motion.div>
  )
}

/** "Continue watching": wide cards with the episode, sub/dub, when it was watched and a resume button. */
export default function ContinueRow({ items }) {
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
  }, [measure, items])
  if (!items || !items.length) return null
  const scroll = (d) => ref.current && ref.current.scrollBy({ left: d * ref.current.clientWidth * 0.85, behavior: 'smooth' })
  const arrow = 'flex h-8 w-8 modern:h-10 modern:w-10 modern:rounded-md modern:bg-transparent modern:border-none items-center justify-center rounded-md border border-white/[.07] bg-white/[.04] text-zinc-300 transition hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-30'
  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="sec-title"><History size={17} />Continue watching</h2>
        {canL || canR ? (
          <div className="hidden gap-1.5 sm:flex">
            <button type="button" onClick={() => scroll(-1)} disabled={!canL} aria-label="Scroll left" className={arrow}><ChevronLeft size={17} /></button>
            <button type="button" onClick={() => scroll(1)} disabled={!canR} aria-label="Scroll right" className={arrow}><ChevronRight size={17} /></button>
          </div>
        ) : null}
      </div>
      <div ref={ref} className="no-scrollbar flex snap-x gap-3 overflow-x-auto pb-1">
        {items.map((h, i) => <ContinueCard key={(h.id || 'm' + h.mal) + '-' + i} h={h} i={i} />)}
      </div>
    </section>
  )
}
