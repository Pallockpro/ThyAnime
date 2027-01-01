'use client'
import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import ContinueRow from '../ContinueRow'
import Row from '../Row'
import { GridSkeleton } from '../Skeletons'
import { expectedProvider, GENRES, SOURCE_LABEL } from '../../lib/api'
import { releaseLabel } from '../../lib/news'
import ArtRow, { ArtRowSkeleton } from './ArtRow'
import OnAir from './OnAir'
import PosterCard from './PosterCard'
import Spotlight from './Spotlight'

const TABS = [
  ['trending', 'Trending', '/search/?sort=TRENDING_DESC'],
  ['season', 'This season', '/search/?sort=POPULARITY_DESC'],
  ['popular', 'Popular', '/search/?sort=POPULARITY_DESC'],
  ['top', 'Top rated', '/search/?sort=SCORE_DESC'],
]
const idOf = (a) => a.id || 'm' + a.malId

function Genres() {
  const strip = useRef(null)
  const by = (d) => strip.current?.scrollBy({ left: d * 420, behavior: 'smooth' })
  return (
    <nav className="genres" aria-label="Genres">
      <button onClick={() => by(-1)} aria-label="Scroll genres left"><ChevronLeft size={17} /></button>
      <div ref={strip} className="no-scrollbar">
        {GENRES.map((g) => <Link key={g} href={'/search/?genre=' + encodeURIComponent(g)}>{g}</Link>)}
      </div>
      <button onClick={() => by(1)} aria-label="Scroll genres right"><ChevronRight size={17} /></button>
    </nav>
  )
}

function List({ title, href, items, start, ranked, note }) {
  const [open, setOpen] = useState(false)
  if (items && !items.length) return null
  return (
    <section>
      <div className="shelf-head"><h2>{title}</h2>{href ? <Link href={href}>View all</Link> : null}</div>
      {!items ? <ArtRowSkeleton n={start} /> : (
        <div className="art-rows">
          {items.slice(0, open ? 10 : start).map((a, k) => <ArtRow key={idOf(a)} a={a} rank={ranked ? k + 1 : 0} note={note ? note(a) : null} />)}
        </div>
      )}
      {items && items.length > start ? (
        <button className="more" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? 'Show fewer' : 'Show more'}<ChevronDown size={16} className={open ? 'rotate-180' : ''} />
        </button>
      ) : null}
    </section>
  )
}

export default function Home({ data, rails, base, airing, soon, history }) {
  const [tab, setTab] = useState('trending')
  const active = TABS.find((t) => t[0] === tab)
  const items = rails[tab]?.length ? rails[tab] : base

  // Wide key art first, and something from each shelf, so the lineup isn't only this week's top titles.
  const featured = useMemo(() => {
    const seen = new Set(), out = []
    const add = (list, n) => {
      for (const a of (list || []).filter((x) => x.banner)) {
        if (!n || out.length >= 8) break
        if (seen.has(idOf(a))) continue
        seen.add(idOf(a)); out.push(a); n--
      }
    }
    add((rails.trending || []).filter((a) => a.status === 'RELEASING'), 3)
    add(rails.season, 1); add(rails.trending, 2); add(rails.movies, 1); add(rails.top, 1)
    add(base, 8)
    return out.length ? out : base.slice(0, 6)
  }, [rails, base])

  return (
    <div className="page space-y-9 pt-4 sm:space-y-11 sm:pt-5">
      <div>
        {!data ? <div className="spot shimmer" /> : <Spotlight items={featured} history={history} />}
        <Genres />
      </div>
      {history.length ? <ContinueRow items={history} /> : null}
      <OnAir />

      <div className="split">
        <section className="min-w-0">
          <div className="big-tabs no-scrollbar">
            <div role="group" aria-label="Lists">
              {TABS.map(([k, label]) => (
                <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k}>
                  {label}{tab === k ? <motion.i layoutId="home-tab" transition={{ type: 'spring', stiffness: 460, damping: 36 }} /> : null}
                </button>
              ))}
            </div>
            <Link href={active[2]}>View all</Link>
          </div>
          {!data ? <GridSkeleton n={20} cols="sm:grid-cols-3 md:grid-cols-4 2xl:grid-cols-5" /> : (
            <div key={tab} className="posters deal">{items.slice(0, 20).map((a, i) => <PosterCard key={idOf(a)} a={a} i={i} />)}</div>
          )}
        </section>
        <aside className="min-w-0 space-y-10">
          <List title="Top airing" items={data ? airing : null} start={5} ranked />
          <List title="Coming soon" href="/news/#soon" items={soon} start={4} note={(a) => <span className="art-row-date">{releaseLabel(a)}</span>} />
        </aside>
      </div>

      <Row title="Top movies" items={rails.movies} header={<div className="shelf-head"><h2>Top movies</h2><Link href="/search/?format=MOVIE">View all</Link></div>} />
      {data?.provider && data.provider !== expectedProvider() ? (
        <p className="text-xs text-zinc-500">{SOURCE_LABEL[expectedProvider()]} is unavailable. Showing data from {SOURCE_LABEL[data.provider] || data.provider}.</p>
      ) : null}
    </div>
  )
}
