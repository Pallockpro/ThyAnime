'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import Dropdown from '../Dropdown'
import { animeHref } from '../../lib/api'
import { art } from '../../lib/tint'
import { KeyArt } from './Spotlight'

const KIND = { TV: 'TV series', MOVIE: 'movies', OVA: 'OVAs', ONA: 'ONAs', SPECIAL: 'specials' }
const ORDER = { POPULARITY_DESC: 'popular', TRENDING_DESC: 'trending', SCORE_DESC: 'top rated', START_DATE_DESC: 'newest', FAVOURITES_DESC: 'most loved' }
const idOf = (a) => a.id || 'm' + a.malId

/** The page's name follows the filters: "Trending anime", "Top rated Action movies". */
function heading({ q, genre, format, sort }) {
  if (q) return 'Results for “' + q + '”'
  if (!genre && !format && !sort) return 'Browse anime'
  const s = [ORDER[sort], genre, KIND[format] || 'anime'].filter(Boolean).join(' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Top of Modern's browse page: the name of what you're looking at, over key art from its first result, then the filters. */
export default function BrowseTop({ q, genre, format, sort, items, hint, setParam, formats, genres, sorts }) {
  const first = items.find((a) => a.banner) || null
  const [lead, setLead] = useState(first) // stays up while the next results load
  useEffect(() => { if (first) setLead(first) }, [first])
  const title = heading({ q, genre, format, sort })
  const look = art(lead?.color, 'browse-top on-media')
  return (
    <>
      <header {...look}>
        <div className="spot-stage" aria-hidden="true">{lead ? <div key={idOf(lead)} className="spot-slide cut"><KeyArt a={lead} /></div> : null}</div>
        <div className="spot-shade" />
        <div className="min-w-0">
          <h1 key={title} className={title.length > 34 ? 'is-long' : ''}>{title}</h1>
          {hint ? (
            <p>
              {hint.corrected ? <>Including results for <button onClick={() => setParam('q', hint.corrected)}>{hint.corrected}</button>{hint.related.length ? ', ' : ''}</> : null}
              {hint.related.length ? (hint.corrected ? 'plus' : 'Plus') + ' popular ' + hint.related.join(' / ') + ' anime' : null}
            </p>
          ) : null}
        </div>
        {lead ? <Link href={animeHref(lead)} className="browse-credit"><span className="truncate">{lead.title}</span></Link> : null}
      </header>
      <div className="browse-bar">
        <div className="big-tabs is-small no-scrollbar">
          <div role="group" aria-label="Format">
            {formats.map(([v, label]) => (
              <button key={v} aria-pressed={format === v} onClick={() => setParam('format', v)}>
                {label}{format === v ? <motion.i layoutId="browse-format" transition={{ type: 'spring', stiffness: 460, damping: 36 }} /> : null}
              </button>
            ))}
          </div>
        </div>
        <Dropdown className="picker" label="Genre" value={genre} onChange={(v) => setParam('genre', v)} options={genres} />
        <Dropdown className="picker" label="Sort by" value={sort} onChange={(v) => setParam('sort', v)} options={sorts} />
      </div>
    </>
  )
}
