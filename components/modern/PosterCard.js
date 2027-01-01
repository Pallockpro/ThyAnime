'use client'
import { useState } from 'react'
import Link from 'next/link'
import { Play, Star } from 'lucide-react'
import { animeHref, fmtScore, formatLabel, STATUS_LABEL } from '../../lib/api'
import { art } from '../../lib/tint'
import { useNow } from '../../lib/useNow'

export const DOT = { RELEASING: 'bg-emerald-400', FINISHED: 'bg-sky-400', NOT_YET_RELEASED: 'bg-amber-400', HIATUS: 'bg-zinc-400', CANCELLED: 'bg-red-400' }

// The poster leans toward the pointer and the light follows it. Written straight to the element: no re-render per move.
function lean(e) {
  if (e.pointerType !== 'mouse') return
  const el = e.currentTarget, r = el.getBoundingClientRect()
  const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
  el.style.setProperty('--ry', ((x - 0.5) * 11).toFixed(1) + 'deg')
  el.style.setProperty('--rx', ((0.5 - y) * 8).toFixed(1) + 'deg')
  el.style.setProperty('--mx', (x * 100).toFixed(0) + '%')
  el.style.setProperty('--my', (y * 100).toFixed(0) + '%')
}
function settle(e) {
  e.currentTarget.style.setProperty('--ry', '0deg')
  e.currentTarget.style.setProperty('--rx', '0deg')
}

/** "EP 13 in 2d" for something that airs within three weeks, or nothing. */
function NextUp({ next }) {
  const now = useNow(60000)
  const ms = next.airingAt * 1000 - now
  if (ms <= 0 || ms > 21 * 86400000) return null
  const h = Math.floor(ms / 3600000)
  const left = h >= 24 ? Math.floor(h / 24) + 'd' : h ? h + 'h' : Math.max(1, Math.floor(ms / 60000)) + 'm'
  return <span className="poster-next">EP {next.episode}<i>in {left}</i></span>
}

export default function PosterCard({ a, i = 0, href, sub }) {
  const [failed, setFailed] = useState(null)
  const meta = [formatLabel(a.format), a.year, a.episodes > 1 ? a.episodes + ' eps' : null].filter(Boolean)
  const look = art(a.color, 'poster')
  return (
    <Link href={href || animeHref(a)} {...look} style={{ ...look.style, '--i': i % 10 }}>
      <span className="poster-frame" onPointerMove={lean} onPointerLeave={settle}>
        <span className="poster-face on-media">
          {a.cover && a.cover !== failed
            ? <img src={a.cover} onError={() => setFailed(a.cover)} alt="" loading="lazy" referrerPolicy="no-referrer" />
            : <span className="poster-blank">{a.title?.[0]}</span>}
          {a.score ? <span className="score"><Star size={11} />{fmtScore(a.score)}</span> : null}
          {sub ? <span className="poster-sub">{sub}</span> : a.nextAiring ? <NextUp next={a.nextAiring} /> : null}
          <span className="poster-more">
            <span className="poster-play"><Play size={16} /></span>
            <span className="line-clamp-2">{(a.genres || []).slice(0, 3).join(', ') || 'Open details'}</span>
          </span>
          <span className="poster-light" />
        </span>
      </span>
      <h3 title={a.title}>
        {DOT[a.status] ? <span title={STATUS_LABEL[a.status]} className={'status ' + DOT[a.status]} /> : null}
        <span className="line-clamp-2">{a.title}</span>
      </h3>
      <p>{meta.join(' · ')}</p>
    </Link>
  )
}
