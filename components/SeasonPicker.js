'use client'
import { useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CalendarClock, Check, ChevronDown } from 'lucide-react'
import { api, animeHref, getHistory, watchHref } from '../lib/api'

const FORMAT = { TV: 'TV', TV_SHORT: 'TV Short', MOVIE: 'Movie', SPECIAL: 'Special', OVA: 'OVA', ONA: 'ONA' }

/**
 * The seasons of the title being watched (its prequel / sequel chain, oldest first), or null while loading, when it
 * has only one, or when AniList can't be reached. Moving to another season of the same chain keeps the list on
 * screen instead of blinking out and back.
 */
export function useSeasons(a) {
  const id = (a && a.id) || 0
  const [list, setList] = useState(null)
  useEffect(() => {
    setList((l) => (l && l.some((s) => s.id === id) ? l : null))
    if (!id) return
    const ac = new AbortController()
    api.seasons({ id }, ac.signal).then((l) => setList(l)).catch(() => {})
    return () => ac.abort()
  }, [id])
  return list && list.length > 1 && list.some((s) => s.id === id) ? list : null
}

const meta = (s) => [FORMAT[s.format] || null, s.year, s.episodes > 1 ? s.episodes + ' eps' : null].filter(Boolean).join(' · ')

/**
 * "Seasons" switcher for the watch page: a row naming the season you're on (and which of how many it is) that opens
 * the full list in place. Picking one opens it in the player at episode 1 — or where you left off in it, if you've
 * watched it before. Seasons that haven't started yet link to their details page instead.
 */
export default function SeasonPicker({ a, list, lang, className = '' }) {
  const [open, setOpen] = useState(false)
  const [spots, setSpots] = useState({})
  const box = useRef(null)
  const ol = useRef(null)
  const uid = useId()
  const calm = useReducedMotion()
  const i = list.findIndex((s) => s.id === a.id)
  const cur = list[i] || a

  useEffect(() => { setOpen(false) }, [a.id])
  // where you are in each season, from "continue watching"
  useEffect(() => {
    if (!open) return
    const m = {}
    for (const h of getHistory()) if (h.id && !(h.id in m)) m[h.id] = h
    setSpots(m)
  }, [open])
  // long franchises: start the open list at the season you're on
  useEffect(() => {
    if (!open || !ol.current) return
    const el = ol.current.querySelector('[aria-current]')
    if (el) ol.current.scrollTop = Math.max(0, el.offsetTop - ol.current.offsetTop - ol.current.clientHeight / 2 + el.offsetHeight / 2)
  }, [open])
  // close on a click / tap outside
  useEffect(() => {
    if (!open) return
    const away = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', away)
    document.addEventListener('touchstart', away, { passive: true })
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('touchstart', away) }
  }, [open])

  return (
    <div ref={box} className={className} onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false) } }}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={uid + '-seasons'}
        className="flex w-full items-center gap-3 p-2.5 text-left outline-none transition hover:bg-white/[.03] focus-visible:bg-white/[.04]">
        <span className="h-12 w-[34px] shrink-0 overflow-hidden rounded-md bg-plum ring-1 ring-white/10">
          {cur.cover ? <img src={cur.cover} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : null}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            Seasons <span className="tabular-nums normal-case tracking-normal text-zinc-400">{i + 1} of {list.length}</span>
          </span>
          <span className="mt-0.5 block truncate text-[13px] font-semibold text-zinc-100">{cur.title}</span>
          <span className="block truncate text-[11px] text-zinc-400">{meta(cur)}</span>
        </span>
        <ChevronDown size={16} className={'shrink-0 text-zinc-400 transition-transform duration-200 ' + (open ? 'rotate-180' : '')} />
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div key="list" id={uid + '-seasons'}
            initial={calm ? { opacity: 0 } : { height: 0, opacity: 0 }} animate={calm ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
            exit={calm ? { opacity: 0 } : { height: 0, opacity: 0 }} transition={{ duration: 0.18, ease: [0.2, 0.7, 0.2, 1] }}
            className="overflow-hidden">
            <ol ref={ol} className="dd-scroll max-h-[min(46vh,22rem)] space-y-0.5 overflow-y-auto px-2 pb-2" aria-label="Seasons">
              {list.map((s, n) => {
                const on = s.id === a.id
                const soon = s.status === 'NOT_YET_RELEASED'
                const h = spots[s.id]
                const resume = !on && !soon && h && h.ep > 1 ? h.ep : 0
                const href = soon ? animeHref(s) : watchHref(s.id, resume || 1, (h && h.lang) || lang, s.malId || undefined)
                return (
                  <li key={s.id}>
                    <Link href={href} aria-current={on ? 'true' : undefined} onClick={() => setOpen(false)}
                      className={'flex items-center gap-3 rounded-lg p-1.5 outline-none transition focus-visible:ring-1 focus-visible:ring-blossom-500 ' + (on ? 'bg-blossom-500/15 ring-1 ring-blossom-500/50' : 'hover:bg-white/[.05]')}>
                      <span className={'w-5 shrink-0 text-center text-[11px] font-bold tabular-nums ' + (on ? 'text-blossom-300' : 'text-zinc-500')}>{n + 1}</span>
                      <span className={'h-[52px] w-9 shrink-0 overflow-hidden rounded bg-plum ring-1 ring-white/10 ' + (soon ? 'opacity-60' : '')}>
                        {s.cover ? <img src={s.cover} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={'line-clamp-2 text-[13px] leading-snug ' + (on ? 'font-semibold text-blossom-300' : 'text-zinc-200')}>{s.title}</span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-zinc-500">
                          <span>{meta(s)}</span>
                          {soon ? <span className="flex items-center gap-1 font-medium text-amber-300/90"><CalendarClock size={11} /> Upcoming</span> : null}
                          {resume ? <span className="font-medium text-zinc-300">· Continue EP {resume}</span> : null}
                        </span>
                      </span>
                      {on ? <Check size={15} className="shrink-0 text-blossom-400" aria-label="Watching" /> : null}
                    </Link>
                  </li>
                )
              })}
            </ol>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
