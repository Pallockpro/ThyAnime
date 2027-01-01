'use client'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { animeHref } from '../../lib/api'
import { airingBetween } from '../../lib/news'
import { art } from '../../lib/tint'
import { useNow } from '../../lib/useNow'
import Countdown from './Countdown'

export const midnight = (days = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + days); return Math.floor(d.getTime() / 1000) }
export const clock = (sec) => new Date(sec * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
const SLOT = 30 * 60 // an episode counts as "on now" for its half-hour slot

/** What's airing from this morning to the day after tomorrow, on one tape. A marker shows where "now" is. */
export default function OnAir() {
  const [rows, setRows] = useState(null)
  const tape = useRef(null)
  const here = useRef(null)
  const now = Math.floor(useNow(30000) / 1000)

  useEffect(() => {
    const ac = new AbortController()
    airingBetween(midnight() - 1, midnight(3), { maxPages: 3 }, ac.signal)
      .then((d) => setRows(d.filter((r) => !r.anime.country || r.anime.country === 'JP').slice(0, 60)))
      .catch((e) => { if (e.name !== 'AbortError') setRows([]) })
    return () => ac.abort()
  }, [])

  const at = rows ? rows.findIndex((r) => r.airingAt + SLOT > now) : -1 // first one that isn't over
  const days = useMemo(() => (rows || []).map((r) => new Date(r.airingAt * 1000).toDateString()), [rows])

  // start the tape at "now", keeping the last finished episode in view
  useEffect(() => {
    const el = tape.current, mark = here.current
    if (el && mark) el.scrollLeft = Math.max(0, mark.offsetLeft - Math.min(200, el.clientWidth * 0.14))
  }, [rows])

  if (rows && !rows.length) return null
  const scroll = (d) => tape.current?.scrollBy({ left: d * tape.current.clientWidth * 0.8, behavior: 'smooth' })
  const next = rows ? rows.findIndex((r) => r.airingAt > now) : -1

  return (
    <section aria-label="On air">
      <div className="shelf-head">
        <h2><span className="live-dot" />On air</h2>
        <Link href="/news/">Full schedule</Link>
        <div className="shelf-arrows">
          <button onClick={() => scroll(-1)} aria-label="Earlier"><ChevronLeft size={19} /></button>
          <button onClick={() => scroll(1)} aria-label="Later"><ChevronRight size={19} /></button>
        </div>
      </div>
      <div ref={tape} className="tape no-scrollbar">
        {!rows ? Array.from({ length: 7 }, (_, k) => <div key={k} className="slot"><span className="shimmer mt-8 h-[92px] w-full rounded-lg" /></div>) : rows.map((r, k) => {
          const day = new Date(r.airingAt * 1000)
          const fresh = k === 0 || days[k] !== days[k - 1]
          const mark = k === at ? <div ref={here} className="tape-now"><span>{clock(now)}</span></div> : null
          const tomorrow = mark && day.toDateString() !== new Date(now * 1000).toDateString() // nothing left today
          const state = r.airingAt + SLOT <= now ? 'is-past' : r.airingAt <= now ? 'is-on' : k === next ? 'is-next' : ''
          return (
            <Fragment key={r.anime.id + '-' + r.episode}>
              {tomorrow ? mark : null}
              {fresh ? (
                <div className="tape-day"><b>{day.toLocaleDateString([], { weekday: 'short' })}</b>{day.toLocaleDateString([], { month: 'short', day: 'numeric' })}</div>
              ) : null}
              {tomorrow ? null : mark}
              <Link href={animeHref(r.anime)} {...art(r.anime.color, 'slot ' + state)}>
                <span className="slot-time">{clock(r.airingAt)}{state === 'is-on' ? <i>On now</i> : state === 'is-past' ? <i>Aired</i> : null}</span>
                <span className="slot-card">
                  <img src={r.anime.cover} alt="" loading="lazy" referrerPolicy="no-referrer" />
                  <span className="min-w-0">
                    <b className="line-clamp-2" title={r.anime.title}>{r.anime.title}</b>
                    <span className="slot-ep">{state === 'is-next' ? <>EP {r.episode} in <Countdown at={r.airingAt} /></> : 'Episode ' + r.episode}</span>
                  </span>
                </span>
              </Link>
            </Fragment>
          )
        })}
      </div>
    </section>
  )
}
