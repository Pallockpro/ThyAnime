'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Clock, Info, Play, Star } from 'lucide-react'
import { animeHref, watchHref, getLang, fmtScore, STATUS_LABEL } from '../lib/api'

const DELAY = 8000
const EASE = [0.22, 1, 0.36, 1]

function Meta({ children }) {
  return <span className="flex items-center gap-1 rounded-md bg-white/[.08] px-2 py-1 text-[11px] font-semibold text-zinc-200 ring-1 ring-inset ring-white/10 backdrop-blur">{children}</span>
}

/**
 * Spotlight carousel. Banner art fills a rounded frame; text and actions sit bottom-left; the poster sits
 * on the right on wide screens; thumbnails of the other slides double as the pager.
 */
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
  const key = String(a.id || a.malId)
  const go = (d) => setI((x) => (x + d + n) % n)
  const navBtn = 'flex h-8 w-8 items-center justify-center rounded-md bg-black/40 text-zinc-200 ring-1 ring-inset ring-white/10 backdrop-blur transition hover:bg-black/60 hover:text-white'
  const genres = (a.genres || []).slice(0, 3)

  return (
    <section aria-roledescription="carousel" aria-label="Spotlight"
      className="relative h-[clamp(360px,40vw,480px)] w-full overflow-hidden rounded-xl bg-plum ring-1 ring-white/[.06]"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <AnimatePresence mode="sync">
        <motion.div key={key + '-bg'} className="absolute inset-0"
          initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.9, ease: EASE }}>
          <img src={img} alt="" referrerPolicy="no-referrer"
            className={'h-full w-full object-cover object-[center_30%] ' + (a.banner ? '' : 'scale-125 blur-xl brightness-75')} />
        </motion.div>
      </AnimatePresence>
      {/* readability: dark at the bottom and on the left, light vignette elsewhere */}
      <div className="absolute inset-0 bg-[linear-gradient(to_top,rgb(var(--ink))_0%,rgb(var(--ink)/.75)_28%,transparent_70%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(var(--ink)/.9)_0%,rgb(var(--ink)/.45)_45%,transparent_75%)]" />
      <div className="absolute inset-0 shadow-[inset_0_0_120px_rgb(0_0_0/.45)]" />

      {/* top bar: label + pager */}
      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between p-3 sm:p-5">
        <span className="flex items-center gap-2 rounded-md bg-black/40 py-1 pl-1 pr-2.5 text-[11px] font-bold uppercase tracking-wider text-white ring-1 ring-inset ring-white/10 backdrop-blur">
          <span className="rounded bg-blossom-500 px-1.5 py-0.5 tabular-nums text-on-accent">#{i + 1}</span> Spotlight
        </span>
        {n > 1 ? (
          <div className="flex items-center gap-1.5">
            <button onClick={() => go(-1)} aria-label="Previous" className={navBtn}><ChevronLeft size={17} /></button>
            <span className="min-w-[3.25rem] rounded-md bg-black/40 px-2 py-1.5 text-center text-xs font-semibold tabular-nums text-zinc-200 ring-1 ring-inset ring-white/10 backdrop-blur">{i + 1} / {n}</span>
            <button onClick={() => go(1)} aria-label="Next" className={navBtn}><ChevronRight size={17} /></button>
          </div>
        ) : null}
      </div>

      {/* poster (wide screens) */}
      <AnimatePresence mode="wait">
        {a.cover ? (
          <motion.div key={key + '-poster'} className="absolute bottom-10 right-8 z-10 hidden w-[clamp(150px,13vw,200px)] lg:block"
            initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.45, ease: EASE }}>
            <Link href={animeHref(a)} tabIndex={-1} aria-hidden="true" className="block">
              <img src={a.cover} alt="" referrerPolicy="no-referrer"
                className="aspect-[2/3] w-full rounded-lg object-cover shadow-2xl shadow-black/70 ring-1 ring-white/15 transition duration-300 hover:-translate-y-1" />
            </Link>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* text + actions */}
      <div className="absolute inset-x-0 bottom-0 z-10 p-4 pb-9 sm:p-8 sm:pb-10 lg:pr-[calc(clamp(150px,13vw,200px)+4rem)]">
        <AnimatePresence mode="wait">
          <motion.div key={key + '-txt'} className="max-w-2xl"
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.35, ease: EASE }}>
            <div className="mb-3 flex flex-wrap items-center gap-1.5">
              {a.format ? <Meta>{a.format.replace('_', ' ')}</Meta> : null}
              {a.score ? <Meta><Star size={11} className="fill-amber-400 text-amber-400" />{fmtScore(a.score)}</Meta> : null}
              {a.duration ? <Meta><Clock size={11} />{a.duration}m</Meta> : null}
              {a.year ? <Meta>{a.year}</Meta> : null}
              {STATUS_LABEL[a.status] ? <Meta><span className={'h-1.5 w-1.5 rounded-full ' + (a.status === 'RELEASING' ? 'bg-emerald-400' : 'bg-sky-400')} />{STATUS_LABEL[a.status]}</Meta> : null}
            </div>
            <h1 className="line-clamp-2 text-[1.7rem] font-extrabold leading-[1.1] tracking-tight text-white [text-wrap:balance] sm:text-[2.6rem]">{a.title}</h1>
            {genres.length ? (
              <p className="mt-2 text-xs font-medium text-zinc-400">{genres.join('  ·  ')}</p>
            ) : null}
            <p className="mt-3 hidden max-w-xl text-sm leading-relaxed text-zinc-300/90 sm:line-clamp-2">{a.description}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {a.id || a.malId ? (
                <Link href={watchHref(a.id, 1, getLang(), a.malId)}
                  className="flex items-center gap-2 rounded-lg bg-blossom-500 px-5 py-2.5 text-sm font-semibold text-on-accent shadow-lg shadow-blossom-500/25 transition hover:bg-blossom-600">
                  <Play size={15} className="fill-current" /> Watch now
                </Link>
              ) : null}
              <Link href={animeHref(a)} className="flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-inset ring-white/15 backdrop-blur transition hover:bg-white/[.16]">
                <Info size={15} /> Details
              </Link>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* slide indicators + autoplay progress */}
      {n > 1 ? (
        <div className="absolute bottom-3 left-4 right-4 z-10 flex gap-1.5 sm:left-8 sm:right-auto">
          {items.map((x, k) => (
            <button key={k} onClick={() => setI(k)} aria-label={'Slide ' + (k + 1)} aria-current={k === i}
              className={'relative h-1 overflow-hidden rounded-full bg-white/20 transition-all duration-300 hover:bg-white/40 ' + (k === i ? 'w-10' : 'w-4')}>
              {k === i ? (
                <motion.span key={i + String(paused)} className="absolute inset-y-0 left-0 block bg-blossom-500"
                  initial={{ width: paused ? '100%' : 0 }} animate={{ width: '100%' }} transition={{ duration: paused ? 0 : DELAY / 1000, ease: 'linear' }} />
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  )
}
