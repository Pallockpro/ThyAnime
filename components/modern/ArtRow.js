'use client'
import Link from 'next/link'
import { Star } from 'lucide-react'
import { animeHref, fmtScore, formatLabel } from '../../lib/api'
import { art } from '../../lib/tint'
import { DOT } from './PosterCard'

const hide = (e) => { e.currentTarget.style.visibility = 'hidden' }

/** A list row with the title's own key art behind it: grey until you point at it. `note` replaces the usual details, `side` sits at the far end. */
export default function ArtRow({ a, rank, note, side, href, className = '' }) {
  const meta = [formatLabel(a.format), a.year, a.episodes > 1 ? a.episodes + ' eps' : null].filter(Boolean)
  return (
    <Link href={href || animeHref(a)} {...art(a.color, 'art-row ' + className)}>
      <img className="art-row-bg" src={a.banner || a.cover} alt="" loading="lazy" referrerPolicy="no-referrer" onError={hide} />
      {rank ? <span className="rank">{rank}</span> : null}
      <img className="art-row-cover" src={a.cover} alt="" loading="lazy" referrerPolicy="no-referrer" onError={hide} />
      <span className="art-row-text">
        <span className="art-row-title">
          {DOT[a.status] ? <span className={'status ' + DOT[a.status]} /> : null}
          <span className="line-clamp-2">{a.title}</span>
        </span>
        <span className="art-row-meta">
          {note || meta.join(' · ')}
          {!note && a.score ? <span className="art-row-score"><Star size={11} />{fmtScore(a.score)}</span> : null}
        </span>
      </span>
      {side ? <span className="art-row-side">{side}</span> : null}
    </Link>
  )
}

export function ArtRowSkeleton({ n = 5 }) {
  return <div className="art-rows">{Array.from({ length: n }, (_, k) => <div key={k} className="shimmer h-[84px] rounded-lg" />)}</div>
}
