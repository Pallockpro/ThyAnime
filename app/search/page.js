'use client'
import { Suspense, useCallback, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import AnimeCard from '../../components/AnimeCard'
import { GridSkeleton } from '../../components/Skeletons'
import { api, GENRES, expectedProvider, SOURCE_LABEL } from '../../lib/api'
import Logo from '../../components/Logo'
import Dropdown from '../../components/Dropdown'

const FORMATS = [['', 'All'], ['TV', 'TV'], ['MOVIE', 'Movie'], ['OVA', 'OVA'], ['ONA', 'ONA'], ['SPECIAL', 'Special']]
const GENRE_OPTIONS = [['', 'All genres'], ...GENRES.map((g) => [g, g])]
const SORTS = [['', 'Best match'], ['POPULARITY_DESC', 'Popular'], ['TRENDING_DESC', 'Trending'], ['SCORE_DESC', 'Top rated'], ['START_DATE_DESC', 'Newest'], ['FAVOURITES_DESC', 'Most loved']]

function SearchInner() {
  const router = useRouter()
  const sp = useSearchParams()
  const q = sp.get('q') || ''
  const genre = sp.get('genre') || ''
  const format = sp.get('format') || ''
  const sort = sp.get('sort') || ''
  const [items, setItems] = useState([])
  const [page, setPage] = useState(1)
  const [hasNext, setHasNext] = useState(false)
  const [loading, setLoading] = useState(true)
  const [more, setMore] = useState(false)
  const [provider, setProvider] = useState('')
  const [err, setErr] = useState('')

  const setParam = useCallback((k, v) => {
    const u = new URLSearchParams(sp.toString())
    if (v) u.set(k, v); else u.delete(k)
    router.replace('/search/?' + u.toString())
  }, [sp, router])

  useEffect(() => {
    const ac = new AbortController()
    setLoading(true); setErr(''); setItems([]); setPage(1)
    api.search({ q, genre, format, sort, page: 1 }, ac.signal)
      .then((d) => { setItems(d.results || []); setHasNext(!!d.hasNext); setProvider(d.provider || ''); setLoading(false); if (d.error) setErr(d.error) })
      .catch((e) => { if (e.name !== 'AbortError') { setErr(e.message); setLoading(false) } })
    return () => ac.abort()
  }, [q, genre, format, sort])

  const loadMore = () => {
    const next = page + 1
    setMore(true)
    api.search({ q, genre, format, sort, page: next })
      .then((d) => {
        setItems((old) => {
          const seen = new Set(old.map((a) => (a.id || 'm' + a.malId)))
          return old.concat((d.results || []).filter((a) => !seen.has(a.id || 'm' + a.malId)))
        })
        setPage(next); setHasNext(!!d.hasNext); setMore(false)
      })
      .catch(() => setMore(false))
  }

  const chip = (on) => 'relative rounded-md px-3.5 py-1.5 text-sm font-medium transition ' + (on ? 'text-white' : 'text-zinc-400 hover:text-white')

  return (
    <div className="mx-auto max-w-[1600px] px-3 pb-10 pt-6 sm:px-6">
      <h1 className="text-2xl font-bold sm:text-3xl">
        {q ? <>Results for <span className="text-grad">“{q}”</span></> : 'Browse anime'}
      </h1>

      <div className="relative z-30 mt-6 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap rounded-lg border border-white/[.07] bg-white/[.03] p-0.5">
          {FORMATS.map(([v, label]) => (
            <button key={v} onClick={() => setParam('format', v)} className={chip(format === v)}>
              {format === v ? <motion.span layoutId="fmtpill" className="absolute inset-0 rounded-md bg-blossom-500" transition={{ type: 'spring', stiffness: 420, damping: 34 }} /> : null}
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>
        <Dropdown label="Genre" value={genre} onChange={(v) => setParam('genre', v)} options={GENRE_OPTIONS} />
        <Dropdown label="Sort by" value={sort} onChange={(v) => setParam('sort', v)} options={SORTS} />
      </div>

      {provider && provider !== expectedProvider() ? (
        <p className="mt-4 text-xs text-amber-300/80">{SOURCE_LABEL[expectedProvider()]} is unavailable right now — showing results from {SOURCE_LABEL[provider] || provider}.{provider === 'jikan' ? ' (genre filter may be ignored)' : ''}</p>
      ) : null}

      <div className="mt-8">
        {loading ? <GridSkeleton n={18} /> : err && !items.length ? (
          <p className="py-20 text-center text-zinc-400">{err}</p>
        ) : items.length === 0 ? (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="py-24 text-center">
            <div className="animate-float flex justify-center"><Logo size={64} /></div>
            <p className="mt-4 text-zinc-400">Nothing found. Try another spelling or fewer filters.</p>
          </motion.div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
              {items.map((a, i) => <AnimeCard key={(a.id || 'm' + a.malId) + '-' + i} a={a} i={i} />)}
            </div>
            <AnimatePresence>
              {hasNext ? (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-12 flex justify-center">
                  <button onClick={loadMore} disabled={more}
                    className="glass rounded-lg px-8 py-3 font-semibold transition hover:bg-blossom-500/30 disabled:opacity-60">
                    {more ? 'Loading…' : 'Load more'}
                  </button>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </>
        )}
      </div>
    </div>
  )
}

export default function SearchPage() {
  return <Suspense fallback={<div className="mx-auto max-w-[1600px] px-3 pt-6 sm:px-6"><GridSkeleton n={12} /></div>}><SearchInner /></Suspense>
}
