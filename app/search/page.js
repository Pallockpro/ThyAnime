'use client'
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion } from 'framer-motion'
import AnimeCard from '../../components/AnimeCard'
import { CardSkeleton, GridSkeleton } from '../../components/Skeletons'
import { api, GENRES, expectedProvider, SOURCE_LABEL } from '../../lib/api'
import Logo from '../../components/Logo'
import Dropdown from '../../components/Dropdown'
import BrowseTop from '../../components/modern/BrowseTop'
import { useModern } from '../../lib/useAppearance'

const FORMATS = [['', 'All'], ['TV', 'TV'], ['MOVIE', 'Movie'], ['OVA', 'OVA'], ['ONA', 'ONA'], ['SPECIAL', 'Special']]
const GENRE_OPTIONS = [['', 'All genres'], ...GENRES.map((g) => [g, g])]
const SORTS = [['', 'Best match'], ['POPULARITY_DESC', 'Popular'], ['TRENDING_DESC', 'Trending'], ['SCORE_DESC', 'Top rated'], ['START_DATE_DESC', 'Newest'], ['FAVOURITES_DESC', 'Most loved']]
const GRID_COLS = 'sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7'
// Start fetching the next page while the bottom of the grid is still this far (px) below the screen.
const PRELOAD = 1200

function SearchInner() {
  const modern = useModern()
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
  const [moreErr, setMoreErr] = useState(false)
  const [provider, setProvider] = useState('')
  const [hint, setHint] = useState(null)   // { corrected, related } — what the search added to the query
  const [err, setErr] = useState('')
  const [gridEl, setGridEl] = useState(null)
  const [cols, setCols] = useState(0)
  const [sentinel, setSentinel] = useState(null)
  const gen = useRef(0)      // bumps on every new search, so late "more" replies from an old search are dropped
  const busy = useRef(false) // one page request at a time

  useEffect(() => { api.warmSearch() }, [])

  const setParam = useCallback((k, v) => {
    const u = new URLSearchParams(sp.toString())
    if (v) u.set(k, v); else u.delete(k)
    router.replace('/search/?' + u.toString())
  }, [sp, router])

  useEffect(() => {
    const g = ++gen.current
    const ac = new AbortController()
    busy.current = false
    setLoading(true); setErr(''); setItems([]); setPage(1); setMore(false); setMoreErr(false); setHint(null)
    api.search({ q, genre, format, sort, page: 1 }, ac.signal)
      .then((d) => {
        if (g !== gen.current) return
        setItems(d.results || []); setHasNext(!!d.hasNext); setProvider(d.provider || ''); setLoading(false)
        setHint(q && (d.corrected || (d.related && d.related.length)) ? { corrected: d.corrected || null, related: d.related || [] } : null)
        if (d.error) setErr(d.error)
      })
      .catch((e) => { if (e.name !== 'AbortError' && g === gen.current) { setErr(e.message); setLoading(false) } })
    return () => ac.abort()
  }, [q, genre, format, sort])

  const loadMore = useCallback(() => {
    if (busy.current) return
    busy.current = true
    const g = gen.current
    const next = page + 1
    setMore(true); setMoreErr(false)
    api.search({ q, genre, format, sort, page: next })
      .then((d) => {
        if (g !== gen.current) return
        setItems((old) => {
          const seen = new Set(old.map((a) => (a.id || 'm' + a.malId)))
          return old.concat((d.results || []).filter((a) => !seen.has(a.id || 'm' + a.malId)))
        })
        setPage(next); setHasNext(!!d.hasNext)
      })
      .catch(() => { if (g === gen.current) setMoreErr(true) })
      .finally(() => { if (g === gen.current) { busy.current = false; setMore(false) } })
  }, [q, genre, format, sort, page])

  // How many columns the grid has right now (changes with the window width).
  useEffect(() => {
    if (!gridEl) return
    const measure = () => setCols(getComputedStyle(gridEl).gridTemplateColumns.split(' ').filter(Boolean).length)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(gridEl)
    return () => ro.disconnect()
  }, [gridEl])

  // Infinite scroll: an invisible marker sits under the grid; when it comes within PRELOAD px of the screen,
  // fetch the next page. The position is measured fresh each time (after every page lands too), so a tall
  // screen keeps filling up, but we never fetch a page the reader isn't close to.
  const check = useCallback(() => {
    if (!sentinel || !hasNext || loading || more || moreErr || busy.current) return
    if (sentinel.getBoundingClientRect().top < window.innerHeight + PRELOAD) loadMore()
  }, [sentinel, hasNext, loading, more, moreErr, loadMore])
  const checkRef = useRef(check)
  useEffect(() => { checkRef.current = check; check() }, [check])
  useEffect(() => {
    if (!sentinel) return
    const io = new IntersectionObserver(() => checkRef.current(), { rootMargin: '0px 0px ' + PRELOAD + 'px 0px' })
    io.observe(sentinel)
    return () => io.disconnect()
  }, [sentinel])

  // While more pages are coming, only show complete rows: the leftover cards wait for the next page,
  // so the grid never ends in a half-empty row with a gap under it.
  const shown = hasNext && !moreErr && cols > 1 && items.length > cols ? items.slice(0, items.length - (items.length % cols)) : items
  const skeletons = (n) => Array.from({ length: n }, (_, k) => <CardSkeleton key={'sk' + k} />)

  const chip = (on) => 'relative rounded-md px-3.5 py-1.5 text-sm font-medium transition ' + (on ? 'text-on-accent' : 'text-zinc-400 hover:text-white')

  return (
    <div className={modern ? 'page pt-4 sm:pt-5' : 'mx-auto max-w-[1600px] px-3 pb-10 pt-6 sm:px-6'}>
      {modern ? (
        <BrowseTop q={q} genre={genre} format={format} sort={sort} items={items} hint={hint} setParam={setParam} formats={FORMATS} genres={GENRE_OPTIONS} sorts={SORTS} />
      ) : (
        <>
          <h1 className="text-2xl font-bold sm:text-3xl">
            {q ? <>Results for <span className="text-grad">“{q}”</span></> : 'Browse anime'}
          </h1>
          {hint ? (
            <p className="mt-2 text-sm text-zinc-400">
              {hint.corrected ? (
                <>Including results for{' '}
                  <button onClick={() => setParam('q', hint.corrected)} className="font-medium text-zinc-200 underline decoration-white/20 underline-offset-4 transition hover:decoration-white/60">{hint.corrected}</button>
                </>
              ) : null}
              {hint.corrected && hint.related.length ? ' · ' : null}
              {hint.related.length ? <>{hint.corrected ? 'plus' : 'Plus'} popular {hint.related.join(' / ')} anime</> : null}
            </p>
          ) : null}

          <div className="relative z-30 mt-6 flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap rounded-lg border border-white/[.07] bg-white/[.03] p-0.5">
              {FORMATS.map(([v, label]) => (
                <button key={v} aria-pressed={format === v} onClick={() => setParam('format', v)} className={chip(format === v)}>
                  {format === v ? <motion.span layoutId="fmtpill" className="absolute inset-0 rounded-md bg-blossom-500" transition={{ type: 'spring', stiffness: 420, damping: 34 }} /> : null}
                  <span className="relative">{label}</span>
                </button>
              ))}
            </div>
            <Dropdown label="Genre" value={genre} onChange={(v) => setParam('genre', v)} options={GENRE_OPTIONS} />
            <Dropdown label="Sort by" value={sort} onChange={(v) => setParam('sort', v)} options={SORTS} />
          </div>
        </>
      )}

      {provider && provider !== expectedProvider() ? (
        <p className="mt-4 text-xs text-amber-300/80">{SOURCE_LABEL[expectedProvider()]} is unavailable right now — showing results from {SOURCE_LABEL[provider] || provider}.{provider === 'jikan' ? ' (genre filter may be ignored)' : ''}</p>
      ) : null}

      <div className={modern ? 'mt-6' : 'mt-8'}>
        {!loading && err && !items.length ? (
          <p className="py-20 text-center text-zinc-400">{err}</p>
        ) : !loading && items.length === 0 ? (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="py-24 text-center">
            <div className="animate-float flex justify-center"><Logo size={64} /></div>
            <p className="mt-4 text-zinc-400">Nothing found. Try another spelling or fewer filters.</p>
          </motion.div>
        ) : (
          <>
            <div ref={setGridEl} className={modern ? 'posters is-wide' : 'grid grid-cols-2 gap-x-3 gap-y-6 ' + GRID_COLS}>
              {loading ? skeletons((cols || 6) * 3) : shown.map((a, i) => <AnimeCard key={(a.id || 'm' + a.malId) + '-' + i} a={a} i={cols ? i % cols : i} />)}
              {/* the next page's placeholders sit right in the grid, filling the next row instead of leaving a gap */}
              {!loading && more ? skeletons(Math.max(cols, 2)) : null}
            </div>
            {!loading && hasNext ? <div ref={setSentinel} aria-hidden className="h-px" /> : null}
            {moreErr ? (
              <div className="mt-8 flex flex-col items-center gap-3 text-sm text-zinc-400">
                Couldn’t load more right now.
                <button onClick={loadMore} className="glass rounded-lg px-6 py-2 font-semibold text-white transition hover:bg-white/10">Try again</button>
              </div>
            ) : !loading && !hasNext && page > 1 ? (
              <p className="mt-10 text-center text-xs text-zinc-500">You’ve reached the end.</p>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}

export default function SearchPage() {
  return <Suspense fallback={<div className="mx-auto max-w-[1600px] px-3 pt-6 sm:px-6"><GridSkeleton n={12} /></div>}><SearchInner /></Suspense>
}
