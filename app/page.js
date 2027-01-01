'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import { CalendarClock, ChevronDown, ChevronLeft, ChevronRight, Clapperboard, Flame, Sparkles, Star, Trophy, Tv, ListFilter } from 'lucide-react'
import Hero from '../components/Hero'
import Row from '../components/Row'
import { getAppearance } from '../lib/theme'
import ContinueRow from '../components/ContinueRow'
import AnimeCard from '../components/AnimeCard'
import { GridSkeleton, HeroSkeleton, ListSkeleton } from '../components/Skeletons'
import { api, animeHref, fmtScore, getHistory, expectedProvider, GENRES, SOURCE_LABEL } from '../lib/api'
import { airingBetween, upcoming, releaseLabel } from '../lib/news'

const TABS = [
  ['trending', 'Trending', '/search/?sort=TRENDING_DESC'],
  ['season', 'This season', '/search/?sort=POPULARITY_DESC'],
  ['popular', 'Popular', '/search/?sort=POPULARITY_DESC'],
]
const DOT = { RELEASING: 'bg-emerald-400', FINISHED: 'bg-sky-400', NOT_YET_RELEASED: 'bg-amber-400' }

/* ── small building blocks ─────────────────────────────────────────── */

function Panel({ title, icon, action, children, className = '' }) {
  return (
    <section className={'panel min-w-0 rounded-xl p-3 sm:p-4 modern:sm:p-5 ' + className}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="sec-title">{icon}{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

/** Compact list row: thumbnail, title with status dot, small meta. Optional rank number on the left. */
function ListItem({ a, rank, extra, href }) {
  return (
    <Link href={href || animeHref(a)} className="group flex items-center gap-3 rounded-lg p-1.5 transition hover:bg-white/[.05]">
      {rank ? <span className={'w-6 shrink-0 text-center text-lg font-extrabold tabular-nums modern:mr-1 modern:text-2xl modern:italic modern:tracking-tighter ' + (rank <= 3 ? 'text-blossom-400' : 'text-zinc-600')}>{rank}</span> : null}
      <img src={a.cover} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} loading="lazy" referrerPolicy="no-referrer" className="h-[60px] w-11 modern:h-[72px] modern:w-[52px] shrink-0 rounded-md bg-plum object-cover" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[13px] modern:text-sm font-semibold leading-snug text-zinc-100 transition-colors group-hover:text-blossom-400">
          {DOT[a.status] ? <span className={'h-1.5 w-1.5 shrink-0 rounded-full ' + DOT[a.status]} /> : null}
          <span className="line-clamp-1">{a.title}</span>
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] modern:text-xs font-medium text-zinc-500">
          {a.format ? <span>{a.format.replace('_', ' ')}</span> : null}
          {a.year ? <span>{a.year}</span> : null}
          {a.episodes ? <span className="flex items-center gap-0.5"><Tv size={11} />{a.episodes}</span> : null}
          {a.score ? <span className="flex items-center gap-0.5"><Star size={11} />{fmtScore(a.score)}</span> : null}
          {extra}
        </span>
      </span>
    </Link>
  )
}

function ExpandList({ items, render, start = 5, max = 10 }) {
  const [open, setOpen] = useState(false)
  const shown = items.slice(0, open ? max : start)
  return (
    <>
      <div className="space-y-0.5">{shown.map(render)}</div>
      {items.length > start ? (
        <button onClick={() => setOpen((o) => !o)} aria-label={open ? 'Show less' : 'Show more'}
          aria-expanded={open} className="mt-2 flex w-full modern:min-h-10 modern:bg-white/[.035] items-center justify-center rounded-lg py-1.5 text-zinc-500 transition hover:bg-white/[.04] hover:text-white">
          <ChevronDown size={18} className={'transition-transform ' + (open ? 'rotate-180' : '')} />
        </button>
      ) : null}
    </>
  )
}

function GenreStrip() {
  const ref = useRef(null)
  const by = (d) => ref.current && ref.current.scrollBy({ left: d * 320, behavior: 'smooth' })
  const btn = 'flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-zinc-400 transition hover:bg-white/[.06] hover:text-white'
  return (
    <div className="mt-3 flex items-center gap-1">
      <button onClick={() => by(-1)} aria-label="Scroll genres left" className={btn}><ChevronLeft size={18} /></button>
      <div ref={ref} className="no-scrollbar flex flex-1 gap-2 overflow-x-auto [mask-image:linear-gradient(to_right,transparent,#000_24px,#000_calc(100%-24px),transparent)] px-6">
        {GENRES.map((g) => (
          <Link key={g} href={'/search/?genre=' + encodeURIComponent(g)}
            className="shrink-0 rounded-md border border-white/[.07] bg-white/[.03] px-3.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-blossom-500/50 hover:text-white">
            {g}
          </Link>
        ))}
      </div>
      <button onClick={() => by(1)} aria-label="Scroll genres right" className={btn}><ChevronRight size={18} /></button>
    </div>
  )
}

/* ── sidebar: airing schedule ──────────────────────────────────────── */

const DAY = 86400
function dayStart(offset) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + offset); return Math.floor(d.getTime() / 1000) }

function Schedule() {
  const [day, setDay] = useState(0)
  const [rows, setRows] = useState(null)
  const days = useMemo(() => Array.from({ length: 7 }, (_, k) => {
    const d = new Date(dayStart(k) * 1000)
    return { k, name: k === 0 ? 'Today' : d.toLocaleDateString([], { weekday: 'short' }), date: d.toLocaleDateString([], { month: 'short', day: 'numeric' }) }
  }), [])
  useEffect(() => {
    const ac = new AbortController()
    setRows(null)
    const from = dayStart(day)
    airingBetween(from - 1, from + DAY, { maxPages: 2 }, ac.signal)
      .then(setRows).catch((e) => { if (e.name !== 'AbortError') setRows([]) })
    return () => ac.abort()
  }, [day])
  return (
    <Panel title="Airing schedule" icon={<CalendarClock size={17} />}
      action={<Link href="/news/" className="text-xs font-medium text-zinc-500 hover:text-white">View all</Link>}>
      <div className="no-scrollbar -mx-1 mb-3 flex gap-1 overflow-x-auto px-1">
        {days.map((d) => (
          <button key={d.k} onClick={() => setDay(d.k)}
            className={'shrink-0 rounded-md px-2.5 py-1.5 text-left transition ' + (day === d.k ? 'bg-blossom-500 text-on-accent' : 'text-zinc-400 hover:bg-white/[.05] hover:text-white')}>
            <span className="block text-xs font-bold">{d.name}</span>
            <span className={'block text-[10px] ' + (day === d.k ? 'text-on-accent/80' : 'text-zinc-600')}>{d.date}</span>
          </button>
        ))}
      </div>
      {!rows ? <ListSkeleton n={5} /> : rows.length === 0 ? <p className="py-6 text-center text-sm text-zinc-500">Nothing scheduled.</p> : (
        <ExpandList items={rows} start={8} max={20} render={(r, k) => (
          <Link key={r.anime.id + '-' + r.episode + '-' + k} href={animeHref(r.anime)}
            className="group flex items-center gap-3 rounded-md px-1.5 py-1.5 text-[13px] transition hover:bg-white/[.04]">
            <span className="w-[4.25rem] shrink-0 whitespace-nowrap tabular-nums text-zinc-500">{new Date(r.airingAt * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            <span className={'min-w-0 flex-1 truncate ' + (r.airingAt * 1000 < Date.now() ? 'text-zinc-500' : 'text-zinc-200') + ' group-hover:text-blossom-400'}>{r.anime.title}</span>
            <span className="shrink-0 rounded border border-white/10 px-1.5 py-0.5 text-[10px] font-bold text-zinc-300">EP {r.episode}</span>
          </Link>
        )} />
      )}
    </Panel>
  )
}

// Mix shelves so the feature lineup is different from the first five trending posters.
function featured(rails) {
  const picks = []
  const used = new Set()
  const available = (a) => !used.has(a.id || a.malId || a.title)
  const shelves = [rails.movies, rails.trending, rails.top, rails.popular, rails.season].filter(Boolean)
  const add = (list) => {
    const a = list.find(item => available(item) && item.banner) || list.find(available)
    if (a) {
      picks.push(a)
      used.add(a.id || a.malId || a.title)
    }
  }
  shelves.forEach(add)
  const all = shelves.flat()
  while (picks.length < 5 && all.some(available)) add(all)
  return picks
}

function Shelf({ title, href, items, genres = false, ranked = false, subFor }) {
  const [open, setOpen] = useState(false)
  if (!items?.length) return null
  return (
    <Row title={title} items={items} ranked={ranked} subFor={subFor} header={
      <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-6">
        <h2 className="sec-title mr-auto">{title}</h2>
        {genres && (
          <button aria-expanded={open} aria-label="Browse genres" onClick={() => setOpen(!open)}
            className="flex h-10 items-center gap-2 text-sm font-medium text-zinc-400 hover:text-white">
            <ListFilter size={18} /><span className="hidden sm:inline">Genres</span><ChevronDown size={14} className={open ? 'rotate-180' : ''} />
          </button>
        )}
        {href && <Link href={href} aria-label={'View all ' + title} className="flex h-10 items-center gap-1 text-[13px] font-semibold text-zinc-400 hover:text-white">
          View all<ChevronRight size={16} className="sm:hidden" />
        </Link>}
      </div>
    }>
      {open && <div className="mb-5 flex flex-wrap gap-x-5 gap-y-2 border-y border-white/10 py-3">
        {GENRES.map((g) => (
          <Link key={g} href={'/search/?genre=' + encodeURIComponent(g)}
            className="py-1 text-sm font-medium text-zinc-300 hover:underline">{g}</Link>
        ))}
      </div>}
    </Row>
  )
}

/* ── page ──────────────────────────────────────────────────────────── */

export default function Home() {
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [hist, setHist] = useState([])
  const [tick, setTick] = useState(0)
  const [tab, setTab] = useState('trending')
  const [modern] = useState(() => getAppearance().ui === 'modern')
  const [soon, setSoon] = useState(null)

  useEffect(() => {
    const f = () => setHist(getHistory())
    f()
    window.addEventListener('thy-history', f) // fires when account history arrives after sign-in
    return () => window.removeEventListener('thy-history', f)
  }, [])
  useEffect(() => {
    const ac = new AbortController()
    setErr(''); setData(null)
    api.home(ac.signal).then(setData).catch((e) => { if (e.name !== 'AbortError') setErr(e.message) })
    return () => ac.abort()
  }, [tick])
  useEffect(() => {
    const ac = new AbortController()
    upcoming({ sort: 'popular' }, ac.signal).then((d) => setSoon(d.results || [])).catch((e) => { if (e.name !== 'AbortError') setSoon([]) })
    return () => ac.abort()
  }, [])

  const rails = (data && data.rails) || {}
  const base = rails.trending && rails.trending.length ? rails.trending : (rails.popular || [])
  const withBanner = base.filter((a) => a.banner)
  const hero = (withBanner.length >= 3 ? withBanner : base).slice(0, 8)
  // currently airing: this season's rail first, then anything airing in the other rails (deduplicated)
  const airing = useMemo(() => {
    const seen = new Set(), out = []
    for (const a of [...(rails.season || []), ...(rails.trending || []), ...(rails.popular || [])]) {
      const k = a.id || 'm' + a.malId
      if (a.status === 'RELEASING' && !seen.has(k)) { seen.add(k); out.push(a) }
    }
    return out.slice(0, 10)
  }, [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const tabMeta = TABS.find((t) => t[0] === tab) || TABS[0]
  const tabItems = rails[tab] && rails[tab].length ? rails[tab] : base

  if (err) return (
    <div className="flex h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-lg text-zinc-300">Couldn’t load anime right now.</p>
      <p className="text-sm text-zinc-500">{err}</p>
      <button onClick={() => setTick((t) => t + 1)} className="rounded-lg bg-blossom-500 px-5 py-2.5 text-sm font-semibold text-on-accent transition hover:bg-blossom-600">Try again</button>
    </div>
  )

  if (modern) return (
    <div className="mx-auto max-w-[1600px] space-y-8 px-[var(--gutter)] pt-4 sm:space-y-10 sm:pt-6">
      {!data ? <HeroSkeleton /> : <Hero items={featured(rails)} modern history={hist} />}
      <ContinueRow items={hist} />
      {!data ? <GridSkeleton n={6} /> : <Shelf title="Trending now" items={base} href={TABS[0][2]} genres ranked />}
      <Shelf title="This season" items={rails.season} />
      <div className="home-guide grid gap-8 border-y border-white/10 py-8 lg:grid-cols-2 lg:gap-12">
        <Panel title="Top airing" icon={<Flame size={17} />}>
          {!data ? <ListSkeleton n={5} /> : airing.length ? (
            <ExpandList items={airing} render={(a, k) => <ListItem key={k} a={a} rank={k + 1} />} />
          ) : <p className="py-4 text-sm text-zinc-500">Nothing airing right now.</p>}
        </Panel>
        <Schedule />
      </div>
      <Shelf title="Most popular" items={rails.popular} href={TABS[2][2]} />
      <Shelf title="Top movies" items={rails.movies} href="/search/?format=MOVIE" />
      <Shelf title="Top rated" items={rails.top} href="/search/?sort=SCORE_DESC" />
      <Shelf title="Coming soon" items={soon} href="/news/#soon" subFor={releaseLabel} />
      {data?.provider && data.provider !== expectedProvider() && (
        <p className="text-xs text-zinc-500">{SOURCE_LABEL[expectedProvider()]} is unavailable. Showing data from {SOURCE_LABEL[data.provider] || data.provider}.</p>
      )}
    </div>
  )

  return (
    <div className="mx-auto max-w-[1600px] px-3 pt-3 sm:px-6">
      {!data ? <HeroSkeleton /> : <Hero items={hero} />}
      <GenreStrip />

      {data && data.provider && data.provider !== expectedProvider() ? (
        <p className="mt-3 text-xs text-amber-300/80">
          {SOURCE_LABEL[expectedProvider()]} is unavailable right now — showing data from {SOURCE_LABEL[data.provider] || data.provider}.
        </p>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {hist.length ? (
            <div className="min-w-0"><ContinueRow items={hist} /></div>
          ) : null}

          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex rounded-lg border border-white/[.07] bg-white/[.03] p-0.5">
                {TABS.map(([k, label]) => (
                  <button key={k} onClick={() => setTab(k)}
                    className={'relative rounded-md px-3.5 py-1.5 text-xs font-bold uppercase tracking-wide transition ' + (tab === k ? 'text-white' : 'text-zinc-500 hover:text-zinc-200')}>
                    {tab === k ? <motion.span layoutId="hometab" className="absolute inset-0 rounded-md bg-white/10" transition={{ type: 'spring', stiffness: 500, damping: 38 }} /> : null}
                    <span className="relative">{label}</span>
                  </button>
                ))}
              </div>
              <Link href={tabMeta[2]} className="flex items-center gap-1 text-xs font-medium text-zinc-500 transition hover:text-white">View all <ChevronRight size={14} /></Link>
            </div>
            {!data ? <GridSkeleton n={10} cols="sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5" /> : (
              <AnimatePresence mode="wait">
                <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
                  className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                  {tabItems.slice(0, 20).map((a, i) => <AnimeCard key={(a.id || a.malId) + '-' + i} a={a} i={i} />)}
                </motion.div>
              </AnimatePresence>
            )}
          </section>

          <div className="grid gap-6 md:grid-cols-2">
            <Panel title="Top rated" icon={<Trophy size={17} />}
              action={<Link href="/search/?sort=SCORE_DESC" className="text-xs font-medium text-zinc-500 hover:text-white">View all</Link>}>
              {!data ? <ListSkeleton n={5} /> : <ExpandList items={rails.top || []} render={(a, k) => <ListItem key={(a.id || a.malId) + '-' + k} a={a} />} />}
            </Panel>
            <Panel title="Top movies" icon={<Clapperboard size={17} />}
              action={<Link href="/search/?format=MOVIE" className="text-xs font-medium text-zinc-500 hover:text-white">View all</Link>}>
              {!data ? <ListSkeleton n={5} /> : <ExpandList items={rails.movies || []} render={(a, k) => <ListItem key={(a.id || a.malId) + '-' + k} a={a} />} />}
            </Panel>
          </div>
        </div>

        <aside className="min-w-0 space-y-6">
          <Panel title="Top airing" icon={<Flame size={17} />}>
            {!data ? <ListSkeleton n={6} /> : airing.length ? (
              <ExpandList items={airing} start={6} render={(a, k) => <ListItem key={(a.id || a.malId) + '-' + k} a={a} rank={k + 1} />} />
            ) : <p className="py-4 text-center text-sm text-zinc-500">Nothing airing right now.</p>}
          </Panel>
          <Schedule />
          <Panel title="Upcoming" icon={<Sparkles size={17} />}
            action={<Link href="/news/" className="text-xs font-medium text-zinc-500 hover:text-white">View all</Link>}>
            {!soon ? <ListSkeleton n={5} /> : soon.length ? (
              <ExpandList items={soon} start={5} render={(a, k) => (
                <ListItem key={(a.id || a.malId) + '-' + k} a={{ ...a, year: null }} extra={<span className="text-amber-300/80">{releaseLabel(a)}</span>} />
              )} />
            ) : <p className="py-4 text-center text-sm text-zinc-500">No upcoming titles.</p>}
          </Panel>
        </aside>
      </div>
    </div>
  )
}
