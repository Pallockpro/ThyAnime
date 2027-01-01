'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Info, Pause, Play, Star } from 'lucide-react'
import { animeHref, watchHref, getLang, fmtScore, formatLabel } from '../../lib/api'
import { art } from '../../lib/tint'
import { useCalm } from '../../lib/useAppearance'
import Countdown from './Countdown'

const keyOf = (a) => a.id || 'm' + a.malId

/** Key art, panned slowly like a camera move across a background painting. Phones get the cover instead. */
export function KeyArt({ a }) {
  const [failed, setFailed] = useState(false)
  const wide = !failed && a.banner
  return (
    <picture className={'key-art' + (wide ? '' : ' no-banner')}>
      {a.cover ? <source media="(max-width: 639px)" srcSet={a.cover} /> : null}
      <img src={wide || a.cover} onError={() => setFailed(true)} alt="" referrerPolicy="no-referrer" />
    </picture>
  )
}

export default function Spotlight({ items, history = [] }) {
  const [{ index, prev, back }, set] = useState({ index: 0, prev: -1, back: false })
  const [paused, setPaused] = useState(false)
  const calm = useCalm()
  const touch = useRef(null)
  const n = items.length
  const show = (to, back) => set((s) => (to === s.index ? s : { index: to, prev: s.index, back: back ?? to < s.index }))
  const go = (step) => set((s) => ({ index: (s.index + step + n) % n, prev: s.index, back: step < 0 }))

  // have the next slide's art ready before the cut
  useEffect(() => {
    const next = items[(index + 1) % n]
    if (next?.banner) { const img = new Image(); img.referrerPolicy = 'no-referrer'; img.src = next.banner }
  }, [index, items, n])

  if (!n) return null
  const a = items[index]
  const last = history.find((h) => (a.id && h.id === a.id) || (a.malId && h.mal === a.malId))
  const facts = [formatLabel(a.format), a.year, a.episodes > 1 ? a.episodes + ' episodes' : a.duration ? a.duration + ' min' : null, (a.genres || []).slice(0, 2).join(', ')].filter(Boolean)
  const next = a.nextAiring && a.nextAiring.airingAt * 1000 > Date.now() ? a.nextAiring : null
  const swipe = (e) => {
    if (!touch.current) return
    const dx = e.changedTouches[0].clientX - touch.current.x, dy = e.changedTouches[0].clientY - touch.current.y
    if (Math.abs(dx) > Math.max(45, Math.abs(dy))) go(dx < 0 ? 1 : -1)
    touch.current = null
  }
  // The bar on the current slide is the clock: when it has filled, the next slide cuts in. Hovering holds both.
  const bar = (k) => (k === index && !calm ? <span key={index} className="spot-fill" onAnimationEnd={() => go(1)} /> : null)

  return (
    <section {...art(a.color, 'spot on-media' + (paused ? ' is-paused' : ''))} aria-roledescription="carousel" aria-label="Featured anime"
      onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }} onTouchEnd={swipe}>
      <div className="spot-stage" aria-hidden="true">
        {[prev, index].filter((k, j, all) => k >= 0 && all.indexOf(k) === j).map((k) => (
          <div key={keyOf(items[k])} className={'spot-slide' + (k === index && prev >= 0 ? (back ? ' cut-back' : ' cut') : '')}><KeyArt a={items[k]} /></div>
        ))}
      </div>
      <div className="spot-shade" />

      {next ? <p key={'n' + index} className="spot-next"><span className="live-dot" />Episode {next.episode} in <Countdown at={next.airingAt} /></p> : null}

      <div key={index} className="spot-copy">
        <h1 className={(a.title?.length || 0) > 34 ? 'is-long' : ''}><Link href={animeHref(a)}>{a.title}</Link></h1>
        <p className="spot-facts">
          {a.score ? <span className="gold"><Star size={14} />{fmtScore(a.score)}</span> : null}
          {facts.map((f) => <span key={f}>{f}</span>)}
        </p>
        {a.description ? <p className="spot-text">{a.description}</p> : null}
        <div className="spot-actions">
          {a.status !== 'NOT_YET_RELEASED' ? (
            <Link href={watchHref(a.id, last?.ep || 1, last?.lang || getLang(), a.malId)} className="btn-art"><Play size={17} />{last ? 'Continue EP ' + last.ep : 'Watch now'}</Link>
          ) : null}
          <Link href={animeHref(a)} className="btn-dark"><Info size={17} />Details</Link>
        </div>
      </div>

      {n > 1 ? (
        <div className="spot-side">
          <div className="spot-buttons">
            <button onClick={() => go(-1)} aria-label="Previous"><ChevronLeft size={18} /></button>
            <button onClick={() => go(1)} aria-label="Next"><ChevronRight size={18} /></button>
            {!calm ? <button onClick={() => setPaused(!paused)} aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}>{paused ? <Play size={15} /> : <Pause size={15} />}</button> : null}
          </div>
          <div className="spines">
            {items.map((x, k) => (
              <button key={keyOf(x)} onClick={() => show(k)} aria-current={k === index} aria-label={x.title} title={x.title}>
                <img src={x.cover} alt="" referrerPolicy="no-referrer" />{bar(k)}
              </button>
            ))}
          </div>
          <div className="spot-ticks">
            {items.map((x, k) => <button key={keyOf(x)} onClick={() => show(k)} aria-current={k === index} aria-label={x.title}><span>{bar(k)}</span></button>)}
          </div>
        </div>
      ) : null}
    </section>
  )
}
