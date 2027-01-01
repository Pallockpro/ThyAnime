'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Clock, Info, Pause, Play, Star } from 'lucide-react'
import Logo from './Logo'
import { animeHref, watchHref, getLang, fmtScore, STATUS_LABEL } from '../lib/api'

const DELAY = 8000
const EASE = [0.22, 1, 0.36, 1]

function Meta({ children }) {
  return <span className="flex items-center gap-1 rounded-md bg-white/[.08] px-2 py-1 text-[11px] font-semibold text-zinc-200 ring-1 ring-inset ring-white/10 backdrop-blur">{children}</span>
}

function Artwork({ banner, cover }) {
  const [failed, setFailed] = useState([])
  const fail = (e) => {
    const url = e.currentTarget.currentSrc || e.currentTarget.src
    setFailed(urls => [...urls, url])
  }
  if (banner && !failed.includes(banner)) {
    return (
      <picture>
        {cover && !failed.includes(cover) && <source media="(max-width: 639px)" srcSet={cover} />}
        <img src={banner} onError={fail} referrerPolicy="no-referrer" className="h-full w-full object-cover object-[center_35%]" alt="" />
      </picture>
    )
  }
  if (!cover || failed.includes(cover)) return <Logo className="absolute right-[10%] top-0 h-full w-2/3 opacity-15 sm:w-1/3" />
  return (
    <>
      <img src={cover} referrerPolicy="no-referrer" className="h-full w-full object-cover opacity-60 blur-xl" alt="" />
      <img src={cover} onError={fail} referrerPolicy="no-referrer" className="absolute right-0 top-0 h-full w-full object-cover object-top sm:w-[48%] sm:object-[center_30%] sm:[mask-image:linear-gradient(90deg,transparent,black_28%)]" alt="" />
    </>
  )
}

function Featured({ items, history }) {
  const [index, select] = useState(0)
  const [paused, setPaused] = useState(false)
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  const touch = useRef(null)
  const reduced = useReducedMotion()
  const n = items.length
  const go = (step) => select((i) => (i + step + n) % n)

  useEffect(() => {
    if (reduced || paused || hover || focus || n < 2) return
    const timer = setTimeout(() => select((index + 1) % n), DELAY)
    return () => clearTimeout(timer)
  }, [index, n, paused, hover, focus, reduced])

  if (!n) return null
  const a = items[index]
  const key = a.id || a.malId || a.title
  const last = history.find((h) => (a.id && h.id === a.id) || (a.malId && h.mal === a.malId))
  const meta = [a.year, a.format?.replace('_', ' '), a.episodes > 1 ? a.episodes + ' episodes' : a.duration && a.duration + ' min', STATUS_LABEL[a.status]].filter(Boolean)
  const arrows = (
    <>
      <button aria-label="Previous" onClick={() => go(-1)}><ChevronLeft /></button>
      <button aria-label="Next" onClick={() => go(1)}><ChevronRight /></button>
    </>
  )
  const swipe = (e) => {
    if (!touch.current) return
    const dx = e.changedTouches[0].clientX - touch.current.x
    const dy = e.changedTouches[0].clientY - touch.current.y
    if (Math.abs(dx) > Math.max(45, Math.abs(dy))) go(dx < 0 ? 1 : -1)
    touch.current = null
  }

  return (
    <section className={'spotlight' + (n > 1 ? ' has-lineup' : '')} aria-label="Featured anime" aria-roledescription="carousel"
      onPointerEnter={e => setHover(e.pointerType === 'mouse')} onPointerLeave={() => setHover(false)}
      onFocus={e => setFocus(e.target.matches(':focus-visible'))} onBlur={() => setFocus(false)}>
      <div className="feature-art on-media relative isolate min-w-0 overflow-hidden rounded-lg bg-[#101114]"
        onTouchStart={e => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }} onTouchEnd={swipe}>
        <AnimatePresence initial={false}>
          <motion.div key={key} className="absolute inset-0 -z-20" initial={{ opacity: 0 }}
            animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : .38 }}>
            <Artwork banner={a.banner} cover={a.cover} />
          </motion.div>
        </AnimatePresence>
        <div className="feature-copy">
          <h1 className={'line-clamp-2 break-words ' + ((a.title?.length || 0) > 25 ? 'long-title' : '')} title={a.title}>{a.title}</h1>
          <div className="feature-meta mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold sm:text-sm">
            {a.score ? <span className="flex items-center gap-1"><Star size={15} className="fill-current" />{fmtScore(a.score)}</span> : null}
            {meta.map((value, i) => <span key={i} className="flex items-center gap-2.5">{i || a.score ? <span className="h-[3px] w-[3px] rounded-full bg-white/70" /> : null}{value}</span>)}
          </div>
          {a.description && <p className="mt-3 hidden max-w-[56ch] text-sm leading-relaxed text-zinc-200 sm:line-clamp-2">{a.description}</p>}
          <div className="mt-5 flex items-center gap-2.5 text-sm font-bold sm:mt-6">
            {(a.id || a.malId) && a.status !== 'NOT_YET_RELEASED' ? (
              <Link href={watchHref(a.id, last?.ep || 1, last?.lang || getLang(), a.malId)} className="feature-play">
                <Play size={18} className="fill-current" />{last ? 'Resume' : 'Watch now'}
              </Link>
            ) : null}
            <Link href={animeHref(a)} className="border border-white/40 bg-black/30 hover:bg-black/60">
              <Info size={18} /> Details
            </Link>
          </div>
        </div>
        {n > 1 && (
          <div className="feature-pager flex items-center">
            <div className="flex items-center lg:hidden">{arrows}</div>
            {items.map((item, k) => (
              <button key={k} aria-label={'Slide ' + (k + 1) + ' — ' + item.title} aria-current={k === index}
                onClick={() => select(k)} className="flex h-10 items-center px-0.5">
                <span className={'h-[3px] w-5 ' + (k === index ? 'bg-white' : 'bg-white/45')} />
              </button>
            ))}
            {!reduced && <button type="button" aria-label={paused ? 'Play slideshow' : 'Pause slideshow'} onClick={() => setPaused(!paused)}>
              {paused ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}
            </button>}
          </div>
        )}
      </div>
      {n > 1 && (
        <div className="feature-list hidden lg:grid">
          <div className="mb-2 flex items-center justify-between pl-2">
            <h2 className="sec-title">Featured</h2>
            <div className="flex items-center">{arrows}</div>
          </div>
          {items.map((item, k) => (
            <button key={item.id || item.malId || item.title} aria-current={k === index} onClick={() => select(k)} className="feature-choice" title={item.title}>
              <span className="relative aspect-video w-[33%] shrink-0 overflow-hidden rounded bg-plum">
                <Artwork banner={item.banner} cover={item.cover} />
                {k === index && <span className="on-media absolute inset-0 flex items-center justify-center bg-black/40"><Play size={20} fill="currentColor" /></span>}
              </span>
              <span className="min-w-0">
                <span className="line-clamp-2 break-words font-semibold leading-snug">{item.title}</span>
                <span className="mt-1 block truncate text-xs text-zinc-500">{[item.format?.replace('_', ' '), item.year, item.duration && item.duration + ' min'].filter(Boolean).join(' · ')}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

export default function Hero({ items, modern, history = [] }) {
  return modern ? <Featured items={items} history={history} /> : <ClassicHero items={items} />
}

function ClassicHero({ items }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const reduced = useReducedMotion()
  const n = items.length
  useEffect(() => {
    if (paused || reduced || n < 2) return
    const t = setTimeout(() => setI((x) => (x + 1) % n), DELAY)
    return () => clearTimeout(t)
  }, [i, paused, reduced, n])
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
