'use client'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { animeHref, formatLabel } from '../../lib/api'
import { airingBetween, countdown, daysUntil, releaseLabel, upcoming } from '../../lib/news'
import { art } from '../../lib/tint'
import { useNow } from '../../lib/useNow'
import { GridSkeleton } from '../Skeletons'
import ArtRow, { ArtRowSkeleton } from './ArtRow'
import Countdown from './Countdown'
import { clock, midnight } from './OnAir'
import PosterCard from './PosterCard'
import { KeyArt } from './Spotlight'

export const WIDE = 'sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7'
const TABS = [['schedule', 'Schedule'], ['soon', 'Coming soon'], ['recent', 'Just aired']]
const spring = { type: 'spring', stiffness: 460, damping: 36 }
const dayOf = (sec) => new Date(sec * 1000).toDateString()
const hourOf = (sec) => new Date(sec * 1000).getHours()
const listed = (rows, all) => (rows || []).filter((r) => all || !r.anime.country || r.anime.country === 'JP')
const keyOf = (r) => r.anime.id + '-' + r.episode

function useAiring(load) {
  const [state, set] = useState({ rows: null, error: '' })
  const [tries, setTries] = useState(0)
  useEffect(() => {
    const ac = new AbortController()
    set({ rows: null, error: '' })
    load(ac.signal)
      .then((rows) => set({ rows, error: '' }))
      .catch((e) => { if (e.name !== 'AbortError') set({ rows: null, error: e.message }) })
    return () => ac.abort()
  }, [load, tries])
  return { ...state, retry: () => setTries((n) => n + 1) }
}
const loadWeek = (signal) => airingBetween(midnight() - 1, midnight(7), {}, signal)
const loadRecent = (signal) => {
  const to = Math.floor(Date.now() / 1000)
  return airingBetween(to - 2 * 86400, to, { desc: true, maxPages: 4 }, signal)
}

function Failed({ error, retry }) {
  return <div className="empty"><p>{error}</p><button onClick={retry} className="btn-plain">Try again</button></div>
}

function Countries({ on, set }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} /><i />
      Chinese and Korean shows too
    </label>
  )
}

/** One airing, as a row with its key art. */
function Airing({ r, now }) {
  const a = r.anime
  const past = r.airingAt <= now
  const note = ['Episode ' + r.episode + (a.episodes ? ' of ' + a.episodes : ''), a.studio].filter(Boolean).join(' · ')
  return (
    <ArtRow a={a} note={note} className={past ? 'is-past' : ''}
      side={<><b>{clock(r.airingAt)}</b><span>{countdown(r.airingAt, now * 1000)}</span></>} />
  )
}

function UpNext({ r }) {
  const a = r.anime
  const day = dayOf(r.airingAt) === dayOf(midnight()) ? '' : new Date(r.airingAt * 1000).toLocaleDateString([], { weekday: 'long' }) + ' '
  return (
    <Link href={animeHref(a)} {...art(a.color, 'up-next on-media')}>
      <span className="spot-stage"><span className="spot-slide"><KeyArt a={a} /></span></span>
      <span className="spot-shade" />
      <img className="up-next-cover" src={a.cover} alt="" referrerPolicy="no-referrer" />
      <span className="up-next-copy">
        <span className="up-next-when"><span className="live-dot" />Up next, {day}{clock(r.airingAt)}</span>
        <span className="up-next-title line-clamp-2">{a.title}</span>
        <span className="up-next-meta">{['Episode ' + r.episode + (a.episodes ? ' of ' + a.episodes : ''), formatLabel(a.format), a.studio].filter(Boolean).join(' · ')}</span>
      </span>
      <Countdown at={r.airingAt} className="up-next-clock" />
    </Link>
  )
}

/** A day, hour by hour. Today starts at the current time, with what already aired folded away above it. */
function Day({ rows, now, today }) {
  const [early, setEarly] = useState(false)
  const done = today ? rows.filter((r) => r.airingAt <= now).length : 0
  const hours = useMemo(() => {
    const out = []
    for (const r of rows) {
      const last = out[out.length - 1], past = today && r.airingAt <= now
      if (last && last.hour === hourOf(r.airingAt) && last.past === past) last.rows.push(r)
      else out.push({ hour: hourOf(r.airingAt), at: r.airingAt, past, rows: [r] })
    }
    return out
  }, [rows, now, today])
  const block = (h) => (
    <section key={h.hour + (h.past ? 'p' : '')} className="hour">
      <h3>{new Date(h.at * 1000).toLocaleTimeString([], { hour: 'numeric' })}</h3>
      <div className="art-rows">{h.rows.map((r) => <Airing key={keyOf(r)} r={r} now={now} />)}</div>
    </section>
  )
  if (!rows.length) return <div className="empty"><p>Nothing is scheduled for this day.</p></div>
  return (
    <div className="hours">
      {done ? (
        <button className="more hours-early" onClick={() => setEarly(!early)} aria-expanded={early}>
          {early ? 'Hide what already aired' : 'Show ' + done + ' that already aired'}<ChevronDown size={16} className={early ? 'rotate-180' : ''} />
        </button>
      ) : null}
      {early ? hours.filter((h) => h.past).map(block) : null}
      {today ? <p className="now-line"><span>{clock(now)}</span></p> : null}
      {hours.filter((h) => !h.past).map(block)}
      {done === rows.length ? <div className="empty"><p>That’s everything for today.</p></div> : null}
    </div>
  )
}

function Schedule() {
  const { rows, error, retry } = useAiring(loadWeek)
  const now = Math.floor(useNow(15000) / 1000)
  const [picked, setDay] = useState(null)
  const [all, setAll] = useState(false)
  const shown = useMemo(() => listed(rows, all), [rows, all])
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const at = midnight(i)
    return { date: new Date(at * 1000), rows: shown.filter((r) => dayOf(r.airingAt) === dayOf(at)) }
  }), [shown])
  const next = shown.find((r) => r.airingAt > now)
  const day = picked ?? Math.max(0, days.findIndex((d) => next && d.rows.includes(next))) // late at night that's already tomorrow

  if (error) return <Failed error={error} retry={retry} />
  return (
    <>
      {!rows ? <div className="up-next shimmer" /> : next ? <UpNext key={keyOf(next)} r={next} /> : null}
      <div className="days no-scrollbar" role="group" aria-label="Day">
        {days.map(({ date, rows: list }, i) => (
          <button key={i} aria-pressed={day === i} onClick={() => setDay(i)}>
            <b>{date.toLocaleDateString([], { weekday: 'short' })}</b>
            <span>{i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : date.toLocaleDateString([], { month: 'short', day: 'numeric' })}{rows ? ', ' + list.length + (list.length === 1 ? ' show' : ' shows') : ''}</span>
            {day === i ? <motion.i layoutId="guide-day" transition={spring} /> : null}
          </button>
        ))}
      </div>
      <div className="guide-note">
        <p>Times are in your time zone ({Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, ' ')}).</p>
        <Countries on={all} set={setAll} />
      </div>
      {!rows ? <ArtRowSkeleton n={8} /> : <Day key={day} rows={days[day].rows} now={now} today={day === 0} />}
    </>
  )
}

function Recent() {
  const { rows, error, retry } = useAiring(loadRecent)
  const now = Math.floor(useNow(30000) / 1000)
  const [all, setAll] = useState(false)
  const days = useMemo(() => {
    const out = []
    for (const r of listed(rows, all)) {
      const d = dayOf(r.airingAt)
      if (out.length && out[out.length - 1].d === d) out[out.length - 1].rows.push(r)
      else out.push({ d, rows: [r] })
    }
    return out
  }, [rows, all])
  const name = (d) => (d === dayOf(midnight()) ? 'Today' : d === dayOf(midnight(-1)) ? 'Yesterday' : new Date(d).toLocaleDateString([], { weekday: 'long' }))

  if (error) return <Failed error={error} retry={retry} />
  return (
    <>
      <div className="guide-note"><p>Everything from the last 48 hours, newest first.</p><Countries on={all} set={setAll} /></div>
      {!rows ? <ArtRowSkeleton n={8} /> : !days.length ? <div className="empty"><p>No new episodes in the last two days.</p></div> : (
        <div className="hours">
          {days.map(({ d, rows: list }) => (
            <section key={d} className="hour is-day">
              <h3>{name(d)}</h3>
              <div className="art-rows">{list.map((r) => <Airing key={keyOf(r)} r={r} now={now} />)}</div>
            </section>
          ))}
        </div>
      )}
    </>
  )
}

const releaseNote = (a) => {
  const n = daysUntil(a)
  return releaseLabel(a) + (n === 0 ? ', today' : n === 1 ? ', tomorrow' : n > 1 && n < 100 ? ', in ' + n + ' days' : '')
}

function Soon() {
  const [sort, setSort] = useState('soon')
  const [{ items, page, hasNext }, set] = useState({ items: null, page: 1, hasNext: false })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [tries, setTries] = useState(0)

  useEffect(() => {
    const ac = new AbortController()
    set({ items: null, page: 1, hasNext: false }); setError('')
    upcoming({ sort, page: 1 }, ac.signal)
      .then((d) => set({ items: d.results, page: 1, hasNext: d.hasNext }))
      .catch((e) => { if (e.name !== 'AbortError') setError(e.message) })
    return () => ac.abort()
  }, [sort, tries])

  const more = () => {
    setBusy(true)
    upcoming({ sort, page: page + 1 })
      .then((d) => set((s) => {
        const seen = new Set(s.items.map((a) => a.id))
        return { items: s.items.concat(d.results.filter((a) => !seen.has(a.id))), page: page + 1, hasNext: d.hasNext }
      }))
      .catch(() => {})
      .finally(() => setBusy(false))
  }

  return (
    <>
      <div className="guide-note">
        <div className="seg" role="group" aria-label="Order">
          {[['soon', 'Out soonest'], ['popular', 'Most wanted']].map(([k, label]) => (
            <button key={k} aria-pressed={sort === k} onClick={() => setSort(k)}>{sort === k ? <motion.i layoutId="guide-sort" transition={spring} /> : null}<span>{label}</span></button>
          ))}
        </div>
      </div>
      {error ? <Failed error={error} retry={() => setTries((n) => n + 1)} /> : !items ? <GridSkeleton n={14} cols={WIDE} /> : !items.length ? (
        <div className="empty"><p>No announced anime found.</p></div>
      ) : (
        <>
          <div key={sort} className="posters is-wide deal">{items.map((a, i) => <PosterCard key={a.id} a={a} i={i} sub={releaseNote(a)} />)}</div>
          {hasNext ? <p className="mt-8 text-center"><button onClick={more} disabled={busy} className="btn-plain">{busy ? 'Loading…' : 'Load more'}</button></p> : null}
        </>
      )}
    </>
  )
}

/** Modern's schedule page: this week hour by hour, what's announced, and what just came out. */
export default function Guide() {
  const [tab, setTab] = useState('schedule')
  // the open tab lives in the #hash, so it can be linked to and survives a refresh
  useEffect(() => {
    const read = () => { const h = window.location.hash.slice(1); if (TABS.some(([k]) => k === h)) setTab(h) }
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  const pick = (k) => { setTab(k); try { window.history.replaceState(null, '', '#' + k) } catch (e) {} }

  return (
    <div className="page pt-6 sm:pt-8">
      <h1 className="sr-only">Schedule</h1>
      <div className="big-tabs is-page no-scrollbar">
        <div role="group" aria-label="Sections">
          {TABS.map(([k, label]) => (
            <button key={k} aria-pressed={tab === k} onClick={() => pick(k)}>{label}{tab === k ? <motion.i layoutId="guide-tab" transition={spring} /> : null}</button>
          ))}
        </div>
      </div>
      {tab === 'schedule' ? <Schedule /> : tab === 'soon' ? <Soon /> : <Recent />}
      <p className="mt-10 text-xs text-zinc-500">Air times come from AniList and can change.</p>
    </div>
  )
}
