'use client'
import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { CalendarClock, ChevronDown, Clock, Info, Play, Star, Youtube } from 'lucide-react'
import Row from '../../components/Row'
import { api, getHistory, getLang, setLang, watchHref, isSingleEpisode, fmtScore, STATUS_LABEL, expectedProvider, SOURCE_LABEL, splitEpisodes, upcomingEpisode, releaseAt, airText, untilText } from '../../lib/api'
import { useNow } from '../../lib/useNow'

const CHUNK = 100
const DOT = { RELEASING: 'bg-emerald-400', FINISHED: 'bg-sky-400', NOT_YET_RELEASED: 'bg-amber-400', HIATUS: 'bg-zinc-400', CANCELLED: 'bg-red-400' }

function Chip({ children, accent }) {
  return <span className={'rounded-md px-2.5 py-1 text-xs font-semibold ' + (accent ? 'bg-blossom-500 text-on-accent' : 'border border-white/[.08] bg-white/[.04] text-zinc-300')}>{children}</span>
}

function AnimeInner() {
  const sp = useSearchParams()
  const idParam = sp.get('id')
  const malParam = sp.get('mal')
  const [a, setA] = useState(null)
  const [eps, setEps] = useState(null)
  const [err, setErr] = useState('')
  const [lang, setL] = useState('sub')
  const [chunk, setChunk] = useState(0)
  const [more, setMore] = useState(false)
  const [last, setLast] = useState(null)

  useEffect(() => { setL(getLang()) }, [])

  useEffect(() => {
    if (!a) return
    const f = () => setLast(getHistory().find((x) => (x.id && x.id === a.id) || (x.mal && x.mal === a.malId)) || null)
    window.addEventListener('thy-history', f)
    return () => window.removeEventListener('thy-history', f)
  }, [a])
  useEffect(() => {
    const ac = new AbortController()
    setA(null); setEps(null); setErr(''); setChunk(0); setMore(false)
    api.anime({ id: idParam, mal: malParam }, ac.signal)
      .then((d) => {
        setA(d)
        const h = getHistory().find((x) => (x.id && x.id === d.id) || (x.mal && x.mal === d.malId))
        setLast(h || null)
        if (d.title) document.title = d.title + ' — ThyAnime'
        return api.episodes(d, ac.signal).then(setEps).catch((e) => { if (e.name !== 'AbortError') setEps({ episodes: [], total: 0 }) })
      })
      .catch((e) => { if (e.name !== 'AbortError') setErr(e.message) })
    return () => ac.abort()
  }, [idParam, malParam])

  // episodes that are out now, then the ones still to come ("not aired yet"); the clock moves them over as they air
  const now = useNow(30000, !!(eps ? eps.upcoming && eps.upcoming.length : a && (a.nextAiring || a.status === 'NOT_YET_RELEASED')))
  const { released, upcoming } = splitEpisodes(eps, now)
  const list = [...released, ...upcoming.map((u) => ({ ...u, up: true }))]
  const chunks = Math.ceil(list.length / CHUNK)
  const shown = list.slice(chunk * CHUNK, chunk * CHUNK + CHUNK)
  // (until the list arrives, the anime's details already know the next one)
  const next = upcoming[0] || (!eps && a ? upcomingEpisode(a, a.nextAiring ? a.nextAiring.episode : 1, now) : null)
  const nextAt = releaseAt(next)

  if (err) return (
    <div className="flex h-[70vh] flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="text-lg text-zinc-300">Couldn’t load this anime.</p><p className="text-sm text-zinc-500">{err}</p>
      <Link href="/" className="mt-2 rounded-lg bg-blossom-500 px-5 py-2.5 text-sm font-semibold text-on-accent">Back home</Link>
    </div>
  )
  if (!a) return (
    <div className="mx-auto max-w-[1600px] px-3 pt-3 sm:px-6 modern:px-[var(--gutter)] modern:pt-5">
      <div className="shimmer h-64 w-full rounded-xl" />
      <div className="mt-6 flex gap-6"><div className="shimmer h-72 w-48 shrink-0 rounded-xl" /><div className="flex-1 space-y-3"><div className="shimmer h-8 w-2/3 rounded" /><div className="shimmer h-4 w-full rounded" /><div className="shimmer h-4 w-5/6 rounded" /></div></div>
    </div>
  )

  const startEp = last && last.ep ? last.ep : 1
  const canWatch = !!(a.id || a.malId)
  const single = isSingleEpisode(a, eps && eps.episodes) // movie / one-episode title → no episode list
  const pickLang = (l) => { setL(l); setLang(l) }
  const facts = [
    ['Type', a.format ? a.format.replace('_', ' ') : null],
    ['Episodes', a.status === 'RELEASING' && eps && released.length && (!a.episodes || released.length < a.episodes)
      ? (a.episodes ? released.length + ' of ' + a.episodes + ' out' : released.length + ' so far') : a.episodes || null],
    ['Duration', a.duration ? a.duration + ' min' : null],
    ['Status', STATUS_LABEL[a.status] || null],
    ['Year', a.year],
    ['Studio', (a.studios || []).slice(0, 2).join(', ') || null],
    ['Score', a.score ? fmtScore(a.score) + ' / 10' : null],
    ['Japanese', a.native],
  ].filter(([, v]) => v)
  const trailer = a.trailer && a.trailer.site === 'youtube' && a.trailer.id ? 'https://www.youtube.com/watch?v=' + a.trailer.id : null

  return (
    <div>
      <div className="mx-auto max-w-[1600px] px-3 pt-3 sm:px-6 modern:px-[var(--gutter)] modern:pt-5">
        <div className="relative h-[clamp(200px,28vw,340px)] w-full overflow-hidden rounded-xl bg-plum modern:h-[clamp(12rem,22vw,20rem)] modern:rounded-lg">
          <img src={a.banner || a.cover} alt="" referrerPolicy="no-referrer" className={'h-full w-full object-cover ' + (a.banner ? '' : 'scale-125 blur-xl')} />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/50 to-ink/10 modern:from-black/30 modern:via-transparent modern:to-transparent" />
        </div>
      </div>

      <div className="relative z-10 mx-auto -mt-32 max-w-[1600px] px-5 sm:-mt-40 sm:px-12 modern:px-[var(--gutter)] modern:-mt-20 modern:md:-mt-24">
        <div className="series-overview grid gap-8 modern:max-md:gap-5 modern:xl:gap-10 md:grid-cols-[auto_minmax(0,1fr)] xl:grid-cols-[auto_minmax(0,1fr)_300px]">
          <motion.img initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            src={a.cover} alt={a.title} referrerPolicy="no-referrer"
            className="mx-auto aspect-[2/3] w-44 shrink-0 self-start rounded-xl object-cover shadow-2xl shadow-black/60 ring-1 ring-white/10 md:mx-0 md:w-56 modern:rounded-md modern:shadow-none modern:md:ml-5 modern:lg:ml-8 modern:lg:w-60 modern:ring-4 modern:ring-ink" />
          <motion.div initial="h" animate="s" variants={{ h: {}, s: { transition: { staggerChildren: 0.07, delayChildren: 0.1 } } }} className="min-w-0 pt-2 md:pt-24 modern:md:pt-[7.5rem] modern:max-md:flex modern:max-md:flex-col">
            <motion.h1 variants={{ h: { opacity: 0, y: 20 }, s: { opacity: 1, y: 0 } }} className="text-3xl font-extrabold series-title modern:break-words modern:max-md:text-center leading-[1.1] tracking-tight [text-wrap:balance] sm:text-[2.6rem]">{a.title}</motion.h1>
            {a.romaji && a.romaji !== a.title ? (
              <motion.p variants={{ h: { opacity: 0 }, s: { opacity: 1 } }} className="mt-2 text-sm text-zinc-400 modern:max-md:text-center">{a.romaji}</motion.p>
            ) : null}
            <motion.div variants={{ h: { opacity: 0, y: 14 }, s: { opacity: 1, y: 0 } }} className="series-meta mt-4 flex flex-wrap items-center gap-2 modern:max-md:justify-center">
              {a.score ? <Chip accent><span className="inline-flex items-center gap-1"><Star size={12} className="fill-current" />{fmtScore(a.score)}</span></Chip> : null}
              {a.format ? <Chip>{a.format.replace('_', ' ')}</Chip> : null}
              {a.year ? <Chip>{a.year}</Chip> : null}
              {STATUS_LABEL[a.status] ? <Chip><span className="inline-flex items-center gap-1.5"><span className={'h-1.5 w-1.5 rounded-full ' + (DOT[a.status] || 'bg-zinc-400')} />{STATUS_LABEL[a.status]}</span></Chip> : null}
              {a.duration ? <Chip><span className="inline-flex items-center gap-1"><Clock size={12} />{a.duration} min</span></Chip> : null}
            </motion.div>
            {a.genres && a.genres.length ? (
              <motion.div variants={{ h: { opacity: 0 }, s: { opacity: 1 } }} className="mt-3 flex flex-wrap gap-1.5 modern:max-md:justify-center">
                {a.genres.map((g) => <Link key={g} href={'/search/?genre=' + encodeURIComponent(g)} className="rounded-md border border-white/[.07] px-2.5 py-1 modern:border-0 modern:text-sm modern:p-0 modern:mr-2 modern:hover:underline text-xs font-medium text-zinc-400 transition hover:border-blossom-500/50 hover:text-white">{g}</Link>)}
              </motion.div>
            ) : null}
            <motion.div variants={{ h: { opacity: 0, y: 14 }, s: { opacity: 1, y: 0 } }} className="mt-5 max-w-3xl modern:max-md:order-last">
              <p className={'whitespace-pre-line text-sm leading-relaxed text-zinc-400 sm:text-[15px] ' + (more ? '' : 'line-clamp-4')}>{a.description || 'No synopsis available.'}</p>
              {a.description && a.description.length > 320 ? (
                <button onClick={() => setMore((m) => !m)} className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-zinc-300 transition hover:text-white">
                  {more ? 'Show less' : 'Show more'} <ChevronDown size={14} className={'transition-transform ' + (more ? 'rotate-180' : '')} />
                </button>
              ) : null}
            </motion.div>
            {next ? (
              <motion.p variants={{ h: { opacity: 0 }, s: { opacity: 1 } }} className="mt-4 inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border border-emerald-400/20 bg-emerald-400/[.07] px-3 py-1.5 text-xs font-medium text-emerald-300">
                <CalendarClock size={14} /> {single ? (a.format === 'MOVIE' ? 'The movie' : 'It') : 'Episode ' + next.number}{nextAt ? (single && a.format === 'MOVIE' ? ' comes out ' : ' airs ') + airText(next) : single && a.format === 'MOVIE' ? ' isn’t out yet' : ' hasn’t aired yet'}
                {next.airingAt ? <span className="rounded bg-emerald-400/15 px-1.5 py-px font-semibold tabular-nums">in {untilText(nextAt - now)}</span> : null}
              </motion.p>
            ) : null}

            <motion.div variants={{ h: { opacity: 0, y: 14 }, s: { opacity: 1, y: 0 } }} className="mt-6 flex flex-wrap items-center gap-3 modern:max-md:justify-center">
              {canWatch && !released.length && next && (eps || a.status === 'NOT_YET_RELEASED') ? (
                // nothing has aired yet: say when it does instead of offering a player with nothing in it
                <Link href={watchHref(a.id, next.number, lang, a.malId)} title="Not aired yet"
                  className="flex items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-400/[.08] px-5 py-2.5 text-sm font-semibold text-amber-200 transition hover:bg-amber-400/15">
                  <CalendarClock size={16} /> {single
                    ? (next.airingAt ? 'Out in ' + untilText(nextAt - now) : nextAt ? 'Out ' + airText(next) : 'Not out yet')
                    : 'EP ' + next.number + (next.airingAt ? ' airs in ' + untilText(nextAt - now) : nextAt ? ' airs ' + airText(next) : ' hasn’t aired yet')}
                </Link>
              ) : canWatch ? (
                <Link href={watchHref(a.id, startEp, lang, a.malId)}
                  className="flex items-center gap-2 rounded-lg bg-blossom-500 px-6 py-2.5 text-sm font-semibold text-on-accent shadow-lg shadow-blossom-500/20 modern:h-12 modern:rounded-md modern:text-[15px] transition hover:bg-blossom-600">
                  <Play size={16} className="fill-current modern:h-[18px] modern:w-[18px]" /> {single ? (last ? 'Continue watching' : a.format === 'MOVIE' ? 'Watch movie' : 'Watch now') : last ? 'Continue EP ' + startEp : 'Watch EP 1'}
                </Link>
              ) : <span className="text-sm text-zinc-500">Streaming isn’t available for this title (no AniList or MAL id found).</span>}
              <div className="relative flex rounded-lg border border-white/[.07] bg-white/[.03] p-0.5">
                {['sub', 'dub'].map((l) => (
                  <button key={l} onClick={() => pickLang(l)} aria-pressed={lang === l} className={'relative rounded-md px-4 py-1.5 text-xs font-bold uppercase transition modern:py-3 ' + (lang === l ? 'text-white' : 'text-zinc-400 hover:text-white')}>
                    {lang === l ? <motion.span layoutId="langpill" className="absolute inset-0 rounded-md bg-white/10" transition={{ type: 'spring', stiffness: 420, damping: 34 }} /> : null}
                    <span className="relative">{l}</span>
                  </button>
                ))}
              </div>
              {trailer ? <a href={trailer} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-lg border border-white/[.07] bg-white/[.04] px-4 py-2.5 text-sm font-medium transition hover:bg-white/10 modern:h-12 modern:rounded-md"><Youtube size={16} /> Trailer</a> : null}
            </motion.div>
            {a.provider && a.provider !== expectedProvider() ? <p className="mt-3 text-xs text-amber-300/80">Details from {SOURCE_LABEL[a.provider] || a.provider} ({SOURCE_LABEL[expectedProvider()]} unavailable).</p> : null}
          </motion.div>

          {/* details panel: beside the text on wide screens, under it otherwise */}
          <motion.aside initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.2 }}
            className="panel self-start rounded-xl p-4 md:col-span-2 xl:col-span-1 xl:mt-24 modern:xl:mt-[7.5rem]">
            <h2 className="sec-title mb-3"><Info size={16} />Details</h2>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px] sm:grid-cols-3 xl:grid-cols-1">
              {facts.map(([k, v]) => (
                <div key={k} className="min-w-0 xl:flex xl:items-baseline xl:justify-between xl:gap-4 xl:border-b xl:border-white/[.05] xl:pb-2.5 xl:last:border-0 xl:last:pb-0">
                  <dt className="text-xs font-medium text-zinc-500">{k}</dt>
                  <dd className="mt-0.5 truncate font-medium text-zinc-200 xl:mt-0 xl:text-right" title={String(v)}>{v}</dd>
                </div>
              ))}
            </dl>
          </motion.aside>
        </div>

        {canWatch && !single ? (
          <section className="mt-12">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="sec-title">Episodes {list.length ? <span className="text-xs font-medium normal-case text-zinc-500">({upcoming.length ? released.length + ' out · ' + upcoming.length + ' not aired yet' : list.length})</span> : null}</h2>
              {chunks > 1 ? (
                <div className="no-scrollbar flex max-w-full gap-2 overflow-x-auto">
                  {Array.from({ length: chunks }).map((_, k) => (
                    <button key={k} onClick={() => setChunk(k)} className={'shrink-0 rounded-md px-3 py-1 modern:min-h-10 modern:px-4 modern:text-sm text-xs font-semibold transition ' + (chunk === k ? 'bg-blossom-500 text-on-accent' : 'border border-white/[.07] bg-white/[.03] text-zinc-400 hover:text-white')}>
                      {k * CHUNK + 1}–{Math.min(list.length, (k + 1) * CHUNK)}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            {!eps ? (
              <div className="episode-grid grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="shimmer h-24 rounded-lg" />)}</div>
            ) : list.length === 0 ? (
              <p className="text-sm text-zinc-500">{a.status === 'NOT_YET_RELEASED' ? 'This anime hasn’t started airing yet.' : 'No episode list yet — it may not have started airing.'}</p>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div key={chunk} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="episode-grid grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {shown.map((e, i) => (
                    <motion.div key={e.number} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.02 }}>
                      {e.up ? (
                        // not out yet: no player to open, just when it airs
                        <div title="Not aired yet" className="panel flex cursor-default gap-3 overflow-hidden rounded-lg p-2 opacity-70">
                          <div className="on-media relative flex h-[72px] w-32 shrink-0 items-center justify-center overflow-hidden rounded-md bg-plum text-zinc-500">
                            <CalendarClock size={22} />
                            <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 text-[11px] font-semibold text-zinc-200">EP {e.number}</span>
                          </div>
                          <div className="min-w-0 py-1">
                            <p className="line-clamp-2 text-sm font-medium text-zinc-300">{e.title || 'Episode ' + e.number}</p>
                            <p className="mt-1 text-xs font-medium text-amber-300/90">
                              Not aired yet{releaseAt(e) ? ' · ' + airText(e) : ''}{e.airingAt ? ' (in ' + untilText(releaseAt(e) - now) + ')' : ''}
                            </p>
                          </div>
                        </div>
                      ) : <Link href={watchHref(a.id, e.number, lang, a.malId)} className="panel group flex gap-3 overflow-hidden rounded-lg p-2 modern:max-sm:items-center transition hover:border-blossom-500/50">
                        <div className="on-media relative h-[72px] w-32 shrink-0 overflow-hidden rounded-md bg-plum">
                          {e.thumbnail ? <img src={e.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" /> : null}
                          <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition group-hover:opacity-100"><Play size={22} className="fill-white" /></span>
                          <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 text-[11px] font-semibold">EP {e.number}</span>
                        </div>
                        <div className="min-w-0 py-1">
                          <p className="line-clamp-2 text-sm font-medium transition group-hover:text-blossom-400">{e.title}</p>
                          <p className="mt-1 text-xs text-zinc-500">{e.airdate || ''}{e.filler ? ' · Filler' : ''}</p>
                        </div>
                      </Link>}
                    </motion.div>
                  ))}
                </motion.div>
              </AnimatePresence>
            )}
          </section>
        ) : null}
      </div>

      <div className="mx-auto mt-12 max-w-[1600px] space-y-8 px-3 sm:px-6 modern:px-[var(--gutter)]">
        <Row title="Related" items={(a.relations || []).map((r) => ({ ...r.card, _rel: r.type }))} subFor={(x) => (x._rel || '').replace(/_/g, ' ').toLowerCase()} />
        <Row title="You might also like" items={a.recommendations} />
      </div>
    </div>
  )
}

export default function AnimePage() {
  return <Suspense fallback={<div className="mx-auto max-w-[1600px] px-3 pt-3 sm:px-6 modern:px-[var(--gutter)] modern:pt-5"><div className="shimmer h-64 rounded-xl" /></div>}><AnimeInner /></Suspense>
}
