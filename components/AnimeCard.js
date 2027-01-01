'use client'
import Link from 'next/link'
import { useState } from 'react'
import { motion } from 'framer-motion'
import { Play, Star } from 'lucide-react'
import { animeHref, fmtScore, STATUS_LABEL } from '../lib/api'

// status → dot colour (airing = green, finished = blue, upcoming = amber)
const DOT = { RELEASING: 'bg-emerald-400', FINISHED: 'bg-sky-400', NOT_YET_RELEASED: 'bg-amber-400', HIATUS: 'bg-zinc-400', CANCELLED: 'bg-red-400' }

export default function AnimeCard({ a, i = 0, href, sub, rank }) {
  const [failed, setFailed] = useState(null)
  const meta = [
    a.format ? a.format.replace('_', ' ') : null,
    a.year || null,
    a.episodes ? a.episodes + (a.episodes === 1 ? ' ep' : ' eps') : null,
  ].filter(Boolean)
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-20px' }}
      transition={{ delay: (i % 6) * 0.03, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="group relative w-full"
    >
      <Link href={href || animeHref(a)} className="block outline-none">
        <div className="on-media relative aspect-[2/3] overflow-hidden rounded-lg bg-plum shadow-md shadow-black/30 modern:shadow-none modern:rounded-[5px] modern:ring-0 modern:group-hover:translate-y-0 ring-1 ring-white/[.06] transition duration-300 group-hover:-translate-y-1 group-hover:shadow-xl group-hover:shadow-black/50 group-hover:ring-blossom-500/70 group-focus-visible:ring-2 group-focus-visible:ring-blossom-500">
          {a.cover && a.cover !== failed ? (
            <img src={a.cover} onError={() => setFailed(a.cover)} alt="" loading="lazy" referrerPolicy="no-referrer"
              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04] group-hover:brightness-75" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-4xl font-bold text-blossom-400">{a.title?.[0]}</div>
          )}
          {a.score ? (
            <span className="absolute left-1.5 top-1.5 modern:hidden flex items-center gap-0.5 rounded-md bg-black/65 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-white ring-1 ring-inset ring-white/10 backdrop-blur">
              <Star size={10} className="fill-amber-400 text-amber-400" />{fmtScore(a.score)}
            </span>
          ) : null}
          <span className="absolute inset-0 flex items-center justify-center opacity-0 transition duration-200 group-hover:opacity-100">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-blossom-500 text-on-accent shadow-lg shadow-black/40">
              <Play size={18} className="ml-0.5 fill-current" />
            </span>
          </span>
          {rank && <span aria-hidden="true" className="poster-rank">{rank}</span>}
          {sub ? (
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-2 pb-1.5 pt-6 text-[11px] font-semibold text-white">{sub}</span>
          ) : null}
        </div>
        <h3 className="mt-2 modern:mt-2.5 modern:text-[15px] modern:tracking-tight flex items-start gap-1.5 text-[13px] font-semibold leading-snug text-zinc-100 transition-colors group-hover:text-blossom-400">
          {DOT[a.status] ? <span title={STATUS_LABEL[a.status]} className={'mt-[5px] modern:hidden h-1.5 w-1.5 shrink-0 rounded-full ' + DOT[a.status]} /> : null}
          <span className="line-clamp-1 modern:line-clamp-2" title={a.title}>{a.title}</span>
        </h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] modern:text-[13px] font-medium text-zinc-500">
          {a.score ? <span className="mr-1 hidden items-center gap-1 font-semibold tabular-nums text-zinc-300 modern:flex"><Star size={12} fill="currentColor" />{fmtScore(a.score)}</span> : null}
          {meta.map((m, k) => <span key={m} className={(k ? 'before:mr-1.5 before:text-zinc-600 before:content-["·"] ' : '') + (a.episodes === 1 && k === meta.length - 1 ? 'modern:hidden' : '')}>{m}</span>)}
        </p>
      </Link>
    </motion.div>
  )
}
