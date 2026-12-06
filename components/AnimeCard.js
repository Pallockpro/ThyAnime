'use client'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { Play, Star, Tv } from 'lucide-react'
import { animeHref, STATUS_LABEL } from '../lib/api'

// status → dot colour (airing = green, finished = blue, upcoming = amber)
const DOT = { RELEASING: 'bg-emerald-400', FINISHED: 'bg-sky-400', NOT_YET_RELEASED: 'bg-amber-400', HIATUS: 'bg-zinc-400', CANCELLED: 'bg-red-400' }

export default function AnimeCard({ a, i = 0, href, sub }) {
  const meta = [
    a.format ? a.format.replace('_', ' ') : null,
    a.year || null,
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
        <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-plum ring-1 ring-white/[.06] transition duration-200 group-hover:ring-blossom-500/70 group-focus-visible:ring-2 group-focus-visible:ring-blossom-500">
          {a.cover ? (
            <img src={a.cover} alt={a.title} loading="lazy" referrerPolicy="no-referrer"
              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04] group-hover:brightness-75" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-4xl font-bold text-blossom-400">{a.title?.[0]}</div>
          )}
          <span className="absolute inset-0 flex items-center justify-center opacity-0 transition duration-200 group-hover:opacity-100">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-blossom-500 text-white shadow-lg shadow-black/40">
              <Play size={18} className="ml-0.5 fill-white" />
            </span>
          </span>
          {sub ? (
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-2 pb-1.5 pt-6 text-[11px] font-semibold text-white">{sub}</span>
          ) : null}
        </div>
        <h3 className="mt-2 flex items-start gap-1.5 text-[13px] font-semibold leading-snug text-zinc-100 transition-colors group-hover:text-blossom-400">
          {DOT[a.status] ? <span title={STATUS_LABEL[a.status]} className={'mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full ' + DOT[a.status]} /> : null}
          <span className="line-clamp-1">{a.title}</span>
        </h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-zinc-500">
          {meta.map((m) => <span key={m}>{m}</span>)}
          {a.episodes ? <span className="flex items-center gap-0.5"><Tv size={11} />{a.episodes}</span> : null}
          {a.score ? <span className="flex items-center gap-0.5"><Star size={11} />{a.score}</span> : null}
        </p>
      </Link>
    </motion.div>
  )
}
