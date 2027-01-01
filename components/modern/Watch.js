'use client'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { AlertTriangle, CalendarClock, ChevronLeft, ChevronRight, Play, Search, Star } from 'lucide-react'
import SeasonPicker from '../SeasonPicker'
import { airText, animeHref, fmtScore, formatLabel, releaseAt, singleLabel, STATUS_LABEL, untilText, watchHref } from '../../lib/api'
import { art } from '../../lib/tint'
import ArtRow from './ArtRow'
import Countdown from './Countdown'
import { KeyArt } from './Spotlight'

/** Shown in place of the player while an episode or movie isn't out yet. */
function NotOut({ a, ep, up, single, latest, go, force }) {
  const at = releaseAt(up), movie = single && a?.format === 'MOVIE'
  return (
    <div className="not-out">
      {a ? <div className="spot-stage" aria-hidden="true"><div className="spot-slide"><KeyArt a={a} /></div></div> : null}
      <div className="spot-shade" />
      <p className="not-out-title">{movie ? 'This movie isn’t out yet' : single ? 'This hasn’t aired yet' : 'Episode ' + ep + ' hasn’t aired yet'}</p>
      <p>{at ? (movie ? 'Out ' : 'Airs ') + airText(up) : 'No release date has been announced.'}</p>
      {up.airingAt ? <Countdown at={up.airingAt} className="not-out-clock" /> : null}
      <div className="spot-actions">
        {latest ? <button onClick={() => go(latest)} className="btn-art"><Play size={17} />Watch EP {latest}</button> : null}
        <button onClick={force} className="btn-dark">Try playing it anyway</button>
      </div>
    </div>
  )
}

function Episode({ x, on, href, innerRef }) {
  return (
    <Link ref={innerRef} href={href} aria-current={on ? 'true' : undefined} className="watch-ep">
      <span className="watch-ep-pic on-media">
        {x.thumbnail ? <img src={x.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" /> : null}
        {on ? <span className="playing" aria-hidden="true"><i /><i /><i /></span> : null}
      </span>
      <span className="min-w-0"><small>EP {x.number}</small><b className="line-clamp-2">{x.title}</b></span>
    </Link>
  )
}

/** Modern's watch page around the player. The player itself (children) and all of the state live in app/watch/page.js. */
export default function Watch({ a, e, ep, lang, pickLang, single, total, gate, upEp, latest, force, go, nextUp, now, avail, isUp, server, pick, seasons, list, listUp, filter, setFilter, listDone, empty, current, aniId, mal, children }) {
  const look = art(a?.color, 'watch')
  const named = e && e.title && e.title !== 'Episode ' + ep
  const facts = a ? [single ? singleLabel(a) : formatLabel(a.format), a.year, single ? (a.duration ? a.duration + ' min' : null) : total ? (a.episodes > total ? total + ' of ' + a.episodes + ' episodes out' : total + ' episodes') : null, STATUS_LABEL[a.status]].filter(Boolean) : []
  const text = single ? a?.description : e?.description
  const picks = single ? (a?.recommendations || []).slice(0, 6) : []
  return (
    <div {...look}>
      <div className="page watch-grid pt-4 sm:pt-5">
        <div className="min-w-0">
          <div className="watch-player on-media">{gate ? <NotOut a={a} ep={ep} up={upEp} single={single} latest={latest} go={go} force={force} /> : children}</div>

          <div className="watch-bar">
            <div className="min-w-0">
              <h1>{single ? a?.title || 'Loading…' : named ? <><span>EP {ep}</span>{e.title}</> : 'Episode ' + ep}</h1>
              {a && !single ? <Link href={animeHref(a)}>{a.title}</Link> : null}
            </div>
            <div className="watch-controls">
              <div className="seg" role="group" aria-label="Audio">
                {['sub', 'dub'].map((l) => (
                  <button key={l} aria-pressed={lang === l} onClick={() => pickLang(l)}>{lang === l ? <motion.i layoutId="watch-lang" transition={{ type: 'spring', stiffness: 460, damping: 36 }} /> : null}<span>{l === 'sub' ? 'Sub' : 'Dub'}</span></button>
                ))}
              </div>
              {single ? null : (
                <>
                  <button className="btn-plain" disabled={ep <= 1} onClick={() => go(ep - 1)} aria-label="Previous episode"><ChevronLeft size={18} /><span>Prev</span></button>
                  <button className="btn-art" disabled={total ? ep >= total && !nextUp : false} onClick={() => go(ep + 1)}>Next<ChevronRight size={18} /></button>
                </>
              )}
            </div>
          </div>

          {nextUp && !gate && !single && releaseAt(nextUp) ? (
            <p className="next-ep mt-4"><span className="live-dot" /><span>Episode {nextUp.number} airs {airText(nextUp)}</span>{nextUp.airingAt ? <Countdown at={nextUp.airingAt} /> : null}</p>
          ) : null}

          {avail.length && !gate ? (
            <div className="servers">
              <span>Server</span>
              {avail.map((s) => {
                const down = !isUp(s)
                return <button key={s.key} aria-pressed={server?.key === s.key} aria-disabled={down} title={down ? s.name + ' is down right now' : undefined} onClick={() => { if (!down) pick(s.key) }}>{down ? <AlertTriangle size={14} /> : null}{s.name}{down ? ', down' : ''}</button>
              })}
              <small>Video not loading? Try another one.</small>
              {avail.some((s) => !isUp(s)) ? <p role="alert">Yozora isn’t responding, so you’re on another server for now. It comes back by itself once it’s up.</p> : null}
            </div>
          ) : null}

          {text ? <p className="series-text mt-6">{text}</p> : null}

          {a ? (
            <Link href={animeHref(a)} className="about">
              <img className="art-row-bg" src={a.banner || a.cover} alt="" referrerPolicy="no-referrer" />
              <img className="about-cover" src={a.cover} alt="" referrerPolicy="no-referrer" />
              <span className="min-w-0">
                <span className="about-title">{a.title}</span>
                <span className="art-row-meta">{a.score ? <span className="art-row-score"><Star size={11} />{fmtScore(a.score)}</span> : null}{facts.join(' · ')}</span>
                {a.description && !single ? <span className="about-text line-clamp-2">{a.description}</span> : null}
              </span>
              <ChevronRight size={20} className="about-go" />
            </Link>
          ) : null}
        </div>

        <aside className="watch-side">
          {seasons && a ? <SeasonPicker a={a} list={seasons} lang={lang} className="seasons" /> : null}
          {single ? (
            picks.length ? <section><div className="shelf-head"><h2>More like this</h2></div><div className="art-rows">{picks.map((p) => <ArtRow key={p.id || p.malId} a={p} />)}</div></section> : null
          ) : (
            <section className="watch-list">
              <div className="watch-list-head">
                <h2>Episodes</h2>
                <label><Search size={15} /><input value={filter} onChange={(ev) => setFilter(ev.target.value)} placeholder="Number or title" aria-label="Filter episodes" /></label>
              </div>
              <div className="dd-scroll">
                {!empty && !list.length && !listUp.length ? <p className="watch-list-note">No episode matches “{filter}”.</p> : null}
                {empty ? (listDone
                  ? <p className="watch-list-note">There’s no episode list for this title. Use Prev and Next to move between episodes.</p>
                  : Array.from({ length: 8 }, (_, i) => <div key={i} className="shimmer mb-2 h-[4.25rem] rounded-lg" />)
                ) : list.map((x) => <Episode key={x.number} x={x} on={x.number === ep} innerRef={x.number === ep ? current : null} href={watchHref(aniId, x.number, lang, mal)} />)}
                {listUp.map((x) => {
                  const at = releaseAt(x)
                  return (
                    <div key={'u' + x.number} ref={x.number === ep ? current : null} aria-current={x.number === ep ? 'true' : undefined} className="watch-ep is-soon">
                      <span className="watch-ep-pic on-media"><CalendarClock size={18} /></span>
                      <span className="min-w-0"><small>EP {x.number}{at ? (x.airingAt ? ', in ' + untilText(at - now) : ', ' + airText(x)) : ', no date yet'}</small><b className="line-clamp-1">{x.title || 'Episode ' + x.number}</b></span>
                    </div>
                  )
                })}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}
