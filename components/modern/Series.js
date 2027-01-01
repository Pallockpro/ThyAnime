'use client'
import { useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { CalendarClock, ChevronDown, Play, Star, Youtube } from 'lucide-react'
import Row from '../Row'
import { airText, expectedProvider, fmtScore, formatLabel, releaseAt, SOURCE_LABEL, STATUS_LABEL, untilText, watchHref } from '../../lib/api'
import { art } from '../../lib/tint'
import ArtRow from './ArtRow'
import Countdown from './Countdown'
import { DOT } from './PosterCard'
import { KeyArt } from './Spotlight'

const sentence = (s) => { const t = (s || '').replace(/_/g, ' ').toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1) }

function Episode({ e, href, now, spot, i }) {
  const delay = { '--i': i % 12 }
  const number = <span className="ep-no">EP {e.number}</span>
  if (e.up) return (
    <div className="ep is-soon" style={delay}>
      <span className="ep-pic on-media"><CalendarClock size={22} />{number}</span>
      <b className="line-clamp-2">{e.title || 'Episode ' + e.number}</b>
      <small>{releaseAt(e) ? airText(e) : 'No date yet'}{e.airingAt ? ', in ' + untilText(releaseAt(e) - now) : ''}</small>
    </div>
  )
  const seen = spot && spot.ep === e.number
  return (
    <Link href={href} className={'ep' + (seen ? ' is-current' : '')} style={delay}>
      <span className="ep-pic on-media">
        {e.thumbnail ? <img src={e.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" /> : null}
        <span className="ep-play"><Play size={17} /></span>
        {number}
        {seen && spot.t > 0 && spot.d > 0 ? <span className="ep-bar" style={{ width: Math.min(100, (spot.t / spot.d) * 100) + '%' }} /> : null}
      </span>
      <b className="line-clamp-2">{e.title}</b>
      <small>{[seen ? 'Last watched' : null, e.airdate, e.filler ? 'Filler' : null].filter(Boolean).join(' · ')}</small>
    </Link>
  )
}

/** Modern's details page. All of its data and state comes from app/anime/page.js, which also draws Classic's. */
export default function Series({ a, eps, list, shown, chunks, chunk, setChunk, size, released, upcoming, next, nextAt, now, last, lang, pickLang, single, canWatch, facts, trailer }) {
  const [more, setMore] = useState(false)
  const startEp = last?.ep || 1
  const notOut = canWatch && !released.length && next && (eps || a.status === 'NOT_YET_RELEASED')
  const related = (a.relations || []).slice(0, 8)
  const look = art(a.color, 'series')
  return (
    <div {...look}>
      <div className="page pt-4 sm:pt-5">
        <header className="series-top on-media">
          <div className="spot-stage" aria-hidden="true"><div className="spot-slide"><KeyArt a={a} /></div></div>
          <div className="spot-shade" />
          <img className="series-cover" src={a.cover} alt="" referrerPolicy="no-referrer" />
          <div className="series-copy">
            <h1 className={(a.title?.length || 0) > 40 ? 'is-long' : ''}>{a.title}</h1>
            {a.romaji && a.romaji !== a.title ? <p className="series-alt">{a.romaji}</p> : null}
            <p className="spot-facts">
              {a.score ? <span className="gold"><Star size={14} />{fmtScore(a.score)}</span> : null}
              {[formatLabel(a.format), a.year, a.episodes > 1 ? a.episodes + ' episodes' : a.duration ? a.duration + ' min' : null].filter(Boolean).map((f) => <span key={f}>{f}</span>)}
              {STATUS_LABEL[a.status] ? <span className="flex items-center gap-2"><span className={'h-[7px] w-[7px] rounded-full ' + DOT[a.status]} />{STATUS_LABEL[a.status]}</span> : null}
            </p>
            <div className="spot-actions">
              {notOut ? (
                <Link href={watchHref(a.id, next.number, lang, a.malId)} className="btn-dark"><CalendarClock size={17} />{nextAt ? 'Out ' + airText(next) : 'Not out yet'}</Link>
              ) : canWatch ? (
                <Link href={watchHref(a.id, startEp, lang, a.malId)} className="btn-art"><Play size={17} />{single ? (last ? 'Continue watching' : a.format === 'MOVIE' ? 'Watch movie' : 'Watch now') : last ? 'Continue EP ' + startEp : 'Watch EP 1'}</Link>
              ) : null}
              <div className="lang" role="group" aria-label="Audio">
                {['sub', 'dub'].map((l) => (
                  <button key={l} onClick={() => pickLang(l)} aria-pressed={lang === l}>
                    {lang === l ? <motion.i layoutId="series-lang" transition={{ type: 'spring', stiffness: 460, damping: 36 }} /> : null}<span>{l === 'sub' ? 'Sub' : 'Dub'}</span>
                  </button>
                ))}
              </div>
              {trailer ? <a href={trailer} target="_blank" rel="noreferrer" className="btn-dark"><Youtube size={18} />Trailer</a> : null}
            </div>
          </div>
        </header>

        <div className="split mt-8">
          <div className="min-w-0 space-y-10">
            {!canWatch ? <p className="text-sm text-zinc-500">Streaming isn’t available for this title. It has no AniList or MyAnimeList id.</p> : null}
            {next && next.airingAt && nextAt > now ? (
              <p className="next-ep"><span className="live-dot" /><span>{single ? 'Premieres' : 'Episode ' + next.number + ' airs'} {airText(next)}</span><Countdown at={next.airingAt} /></p>
            ) : null}
            <section>
              <p className={'series-text ' + (more ? '' : 'line-clamp-4')}>{a.description || 'No synopsis available.'}</p>
              {a.description && a.description.length > 380 ? (
                <button onClick={() => setMore(!more)} className="mt-2 flex items-center gap-1 text-sm font-semibold text-blossom-400">{more ? 'Show less' : 'Read all'}<ChevronDown size={15} className={'transition-transform ' + (more ? 'rotate-180' : '')} /></button>
              ) : null}
              {a.genres?.length ? <div className="series-genres">{a.genres.map((g) => <Link key={g} href={'/search/?genre=' + encodeURIComponent(g)}>{g}</Link>)}</div> : null}
              {a.provider && a.provider !== expectedProvider() ? <p className="mt-3 text-xs text-zinc-500">Details from {SOURCE_LABEL[a.provider] || a.provider}. {SOURCE_LABEL[expectedProvider()]} is unavailable.</p> : null}
            </section>

            {canWatch && !single ? (
              <section>
                <div className="shelf-head">
                  <h2>Episodes</h2>
                  {list.length ? <span className="text-sm text-zinc-500">{upcoming.length ? released.length + ' out, ' + upcoming.length + ' to come' : list.length}</span> : null}
                </div>
                {chunks > 1 ? (
                  <div className="chunks no-scrollbar">
                    {Array.from({ length: chunks }, (_, k) => <button key={k} aria-pressed={chunk === k} onClick={() => setChunk(k)}>{k * size + 1}–{Math.min(list.length, (k + 1) * size)}</button>)}
                  </div>
                ) : null}
                {!eps ? (
                  <div className="eps">{Array.from({ length: 6 }, (_, k) => <div key={k} className="shimmer aspect-video rounded-lg" />)}</div>
                ) : !list.length ? (
                  <p className="text-sm text-zinc-500">{a.status === 'NOT_YET_RELEASED' ? 'This anime hasn’t started airing yet.' : 'There’s no episode list for this title yet.'}</p>
                ) : (
                  <div key={chunk} className="eps deal">{shown.map((e, i) => <Episode key={e.number} e={e} i={i} now={now} spot={last} href={watchHref(a.id, e.number, lang, a.malId)} />)}</div>
                )}
              </section>
            ) : null}
          </div>

          <aside className="min-w-0 space-y-10">
            <section>
              <div className="shelf-head"><h2>Details</h2></div>
              <dl className="facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{k === 'Type' ? formatLabel(a.format) : v}</dd></div>)}</dl>
            </section>
            {related.length ? (
              <section>
                <div className="shelf-head"><h2>Related</h2></div>
                <div className="art-rows">{related.map((r) => <ArtRow key={r.type + (r.card.id || r.card.malId)} a={r.card} note={[sentence(r.type), formatLabel(r.card.format), r.card.year].filter(Boolean).join(' · ')} />)}</div>
              </section>
            ) : null}
          </aside>
        </div>
        <div className="mt-12"><Row title="More like this" items={a.recommendations} /></div>
      </div>
    </div>
  )
}
