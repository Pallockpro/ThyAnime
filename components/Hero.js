'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Clock, Info, Play, Star } from 'lucide-react'
import { animeHref, watchHref, getLang, STATUS_LABEL } from '../lib/api'

const DELAY = 8000

function Meta({ children }) {
  return <span className="flex items-center gap-1 rounded-md bg-black/45 px-2 py-1 text-xs font-medium text-zinc-200 ring-1 ring-white/10 backdrop-blur">{children}</span>
}

/** Spotlight carousel: banner art in a rounded frame, title bottom-left, actions bottom-right, pager top-right. */
export default function Hero({ items }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const n = items.length
  useEffect(() => {
    if (paused || n < 2) return
    const t = setTimeout(() => setI((x) => (x + 1) % n), DELAY)
    return () => clearTimeout(t)
  }, [i, paused, n])
  if (!n) return null
  const a = items[i]
  const img = a.banner || a.cover
  const go = (d) => setI((x) => (x + d + n) % n)
  const navBtn = 'flex h-8 w-8 items-center justify-center rounded-md bg-black/50 text-zinc-200 ring-1 ring-white/10 backdrop-blur transition hover:bg-black/70 hover:text-white'

  return (
    <section className="relative h-[clamp(320px,46vw,500px)] w-full overflow-hidden rounded-xl bg-plum ring-1 ring-white/[.06]"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <AnimatePresence mode="sync">
        <motion.div key={(a.id || a.malId) + '-bg'} className="absolute inset-0"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.7 }}>
          <img src={img} alt="" referrerPolicy="no-referrer"
            className={'h-full w-full object-cover ' + (a.banner ? '' : 'scale-125 blur-md brightness-75')} />
        </motion.div>
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/10" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/20 to-transparent" />

      {/* pager */}
      {n > 1 ? (
        <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5 sm:right-4 sm:top-4">
          <button onClick={() => go(-1)} aria-label="Previous" className={navBtn}><ChevronLeft size={17} /></button>
          <span className="min-w-[3.25rem] rounded-md bg-black/50 px-2 py-1.5 text-center text-xs font-semibold tabular-nums text-zinc-200 ring-1 ring-white/10 backdrop-blur">{i + 1} / {n}</span>
          <button onClick={() => go(1)} aria-label="Next" className={navBtn}><ChevronRight size={17} /></button>
        </div>
      ) : null}
      <span className="absolute left-3 top-3 z-10 rounded-md bg-blossom-500 px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-white sm:left-4 sm:top-4">#{i + 1} Spotlight</span>

      <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col gap-4 p-4 sm:p-7 md:flex-row md:items-end md:justify-between">
        <AnimatePresence mode="wait">
          <motion.div key={(a.id || a.malId) + '-txt'} className="max-w-2xl"
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3 }}>
            <div className="mb-3 flex flex-wrap items-center gap-1.5">
              {a.format ? <Meta>{a.format.replace('_', ' ')}</Meta> : null}
              {a.score ? <Meta><Star size={12} className="fill-yellow-400 text-yellow-400" />{(a.score / 10).toFixed(1)}</Meta> : null}
              {a.duration ? <Meta><Clock size={12} />{a.duration} min</Meta> : null}
              {a.year ? <Meta>{a.year}</Meta> : null}
              {STATUS_LABEL[a.status] ? <Meta><span className={'h-1.5 w-1.5 rounded-full ' + (a.status === 'RELEASING' ? 'bg-emerald-400' : 'bg-sky-400')} />{STATUS_LABEL[a.status]}</Meta> : null}
            </div>
            <h1 className="line-clamp-2 text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">{a.title}</h1>
            <p className="mt-2 line-clamp-2 max-w-xl text-sm text-zinc-300/90">{a.description}</p>
          </motion.div>
        </AnimatePresence>
        <div className="flex shrink-0 gap-2">
          <Link href={animeHref(a)} className="flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/15 backdrop-blur transition hover:bg-white/20">
            <Info size={16} /> Details
          </Link>
          {a.id || a.malId ? (
            <Link href={watchHref(a.id, 1, getLang(), a.malId)}
              className="flex items-center gap-2 rounded-lg bg-blossom-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blossom-600">
              <Play size={16} className="fill-white" /> Watch now
            </Link>
          ) : null}
        </div>
      </div>

      {/* autoplay progress */}
      {n > 1 ? (
        <span className="absolute inset-x-0 bottom-0 z-10 h-0.5 bg-white/10">
          <motion.span key={i + String(paused)} className="block h-full bg-blossom-500"
            initial={{ width: 0 }} animate={{ width: paused ? '0%' : '100%' }} transition={{ duration: paused ? 0 : DELAY / 1000, ease: 'linear' }} />
        </span>
      ) : null}
    </section>
  )
}
