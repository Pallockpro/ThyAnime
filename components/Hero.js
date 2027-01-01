'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Clock, Info, Play, Star } from 'lucide-react'
import Logo from './Logo'
import { animeHref, watchHref, getLang, fmtScore, STATUS_LABEL } from '../lib/api'

const DELAY = 8000
const EASE = [0.22, 1, 0.36, 1]

function Meta({ children }) {
  return <span className="flex items-center gap-1 rounded-md bg-white/[.08] px-2 py-1 text-[11px] font-semibold text-zinc-200 ring-1 ring-inset ring-white/10 backdrop-blur">{children}</span>
}

function Artwork({ banner, cover }) {
  const [failed, setFailed] = useState(null)
  if (banner && !failed) {
    return <img src={banner} onError={() => setFailed(banner)} referrerPolicy="no-referrer" className="h-full w-full object-cover object-[center_35%]" alt="" />
  }
  if (!cover || failed === cover) return <Logo className="absolute right-[10%] top-0 h-full w-2/3 opacity-15 sm:w-1/3" />
  return (
    <>
      <img src={cover} referrerPolicy="no-referrer" className="h-full w-full object-cover opacity-60 blur-xl" alt="" />
      <img src={cover} onError={() => setFailed(cover)} referrerPolicy="no-referrer" className="absolute right-0 top-0 h-full w-full object-cover object-top sm:w-[48%] sm:object-[center_30%] sm:[mask-image:linear-gradient(90deg,transparent,black_28%)]" alt="" />
    </>
  )
}

function Spotlight({ items, index, select, go, reduced }) {
  const a = items[index]
  const key = a.id || a.malId || a.title
  const num = (n) => String(n).padStart(2, '0')
  const meta = [a.format?.replace('_', ' '), a.year, a.duration && a.duration + ' min', STATUS_LABEL[a.status]].filter(Boolean)
  const arrow = 'on-media flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white transition hover:bg-black/75'
  const action = 'flex h-12 items-center justify-center gap-2.5 rounded-full px-5 text-sm font-semibold transition sm:px-7 sm:text-[15px]'

  return (
    <>
      <AnimatePresence initial={false}>
        <motion.div key={key} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : .55 }}>
          <Artwork banner={a.banner} cover={a.cover} />
        </motion.div>
      </AnimatePresence>
      <div className="spotlight-shade absolute inset-0" />
      <div className="spotlight-copy absolute inset-x-0 bottom-0 px-[var(--gutter)] pb-[4.75rem] sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2 sm:pb-0">
        <div className="mb-3 flex items-center gap-2.5 text-xs font-bold uppercase tracking-[.18em] text-blossom-400 sm:mb-4">
          <svg width="19" height="16" viewBox="0 0 19 16" fill="currentColor" aria-hidden="true">
            <path d="M6 0h5L5 16H0zm8 0h5l-6 16H8z" />
          </svg>
          Spotlight
          <span className="ml-1 text-xs font-medium tabular-nums tracking-wider text-zinc-300">{num(index + 1)} / {num(items.length)}</span>
        </div>
        <motion.div key={key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduced ? 0 : .35 }}>
          <h1 className="line-clamp-2 max-w-[16ch] break-words text-[clamp(2.15rem,5vw,4rem)] font-extrabold leading-[1.05] text-white sm:w-[62%]" title={a.title}>{a.title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-medium text-zinc-200 sm:text-sm">
            {a.score ? <span className="flex items-center gap-1.5 font-bold text-white"><Star size={16} className="fill-amber-400 text-amber-400" />{fmtScore(a.score)}</span> : null}
            {meta.map((value, i) => <span key={i} className="flex items-center gap-3">{i || a.score ? <span className="h-1 w-1 rounded-full bg-white/50" /> : null}{value}</span>)}
          </div>
          {a.genres?.length ? (
            <p className="mt-2 line-clamp-1 text-sm font-medium text-zinc-300">{a.genres.slice(0, 3).join('  ·  ')}</p>
          ) : null}
          {a.description ? <p className="mt-4 hidden w-[52%] max-w-[35rem] text-[15px] leading-relaxed text-zinc-300 sm:line-clamp-2">{a.description}</p> : null}
          <div className="mt-6 flex gap-3 sm:mt-7">
            {a.id || a.malId ? (
              <Link href={watchHref(a.id, 1, getLang(), a.malId)} className={action + ' bg-blossom-500 text-on-accent hover:bg-blossom-600'}>
                <Play size={18} className="fill-current" /> Watch now
              </Link>
            ) : null}
            <Link href={animeHref(a)} className={action + ' border border-white/20 bg-white/10 text-white backdrop-blur hover:bg-white/20'}>
              <Info size={19} /> Details
            </Link>
          </div>
        </motion.div>
      </div>

      {items.length > 1 && (
        <div className="absolute bottom-4 left-[var(--gutter)] right-[var(--gutter)] flex items-center justify-between md:bottom-9 sm:left-auto sm:gap-3">
          <button onClick={() => go(-1)} aria-label="Previous" className={arrow}><ChevronLeft size={22} /></button>
          <div className="flex items-center xl:gap-2">
            {items.map((item, k) => (
              <button key={k} onClick={() => select(k)} title={item.title} aria-label={'Slide ' + (k + 1) + ' — ' + item.title} aria-current={k === index}
                className={'relative flex h-10 items-center justify-center px-1.5 xl:h-14 xl:w-10 xl:overflow-hidden xl:rounded-md xl:bg-plum xl:p-0 ' +
                  (k === index ? 'xl:ring-2 xl:ring-blossom-500 xl:ring-offset-2 xl:ring-offset-ink' : 'xl:opacity-65 xl:transition xl:hover:opacity-100')}>
                <span className={'h-1.5 rounded-full xl:hidden ' + (k === index ? 'w-6 bg-blossom-500' : 'w-1.5 bg-white/50')} />
                <span className="hidden text-xs xl:block">{num(k + 1)}</span>
                {item.cover ? <img src={item.cover} referrerPolicy="no-referrer" className="absolute inset-0 hidden h-full w-full object-cover xl:block" alt="" onError={(e) => { e.currentTarget.style.display = 'none' }} /> : null}
              </button>
            ))}
          </div>
          <button onClick={() => go(1)} aria-label="Next" className={arrow}><ChevronRight size={22} /></button>
        </div>
      )}
    </>
  )
}

export default function Hero({ items, modern }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const [focus, setFocus] = useState(false)
  const reduced = useReducedMotion()
  const n = items.length
  useEffect(() => {
    if (paused || focus || reduced || n < 2) return
    const t = setTimeout(() => setI((x) => (x + 1) % n), DELAY)
    return () => clearTimeout(t)
  }, [i, paused, focus, reduced, n])
  if (!n) return null
  const a = items[i]
  const img = a.banner || a.cover
  const key = String(a.id || a.malId)
  const go = (d) => setI((x) => (x + d + n) % n)
  if (modern) return (
    <section aria-roledescription="carousel" aria-label="Spotlight"
      className="spotlight relative overflow-hidden bg-ink"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}>
      <Spotlight items={items} index={i} select={setI} go={go} reduced={reduced} />
    </section>
  )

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
      <div className="on-media absolute inset-x-0 top-0 z-10 flex items-center justify-between p-3 sm:p-5">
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
