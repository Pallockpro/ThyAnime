'use client'
import { Suspense, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { History, Play, CalendarDays, Clapperboard, Compass, House, Menu, Search, Settings, Shuffle, TrendingUp, X } from 'lucide-react'
import { api, animeHref, getHistory, watchHref } from '../lib/api'
import { useModern } from '../lib/useAppearance'
import UserMenu from './UserMenu'
import { Wordmark } from './Logo'
import Online from './modern/Online'

const LINKS = [
  ['Home', '/', House],
  ['Browse', '/search/', Compass],
  ['Trending', '/search/?sort=TRENDING_DESC', TrendingUp],
  ['Movies', '/search/?format=MOVIE', Clapperboard],
  ['News', '/news/', CalendarDays],
]

// Which nav link is highlighted. Trending/Movies/Browse all live on /search/, so the query string decides.
function activeLink(pathname, sp) {
  if (pathname === '/') return 'Home'
  if (pathname.startsWith('/news')) return 'News'
  if (!pathname.startsWith('/search')) return ''
  const format = (sp && sp.get('format')) || ''
  const sort = (sp && sp.get('sort')) || ''
  if (format === 'MOVIE') return 'Movies'
  if (sort === 'TRENDING_DESC') return 'Trending'
  return 'Browse'
}

// `dock`: Modern's bar along the bottom edge on phones and tablets
function NavLinks({ pathname, sp, vertical, dock, onPick }) {
  const current = activeLink(pathname, sp)
  return (
    <nav aria-label="Main" className={dock ? 'dock hidden' : vertical ? 'flex flex-col gap-1' : 'hidden items-center gap-0.5 lg:flex'}>
      {LINKS.map(([name, href, Icon]) => (
        <Link key={name} href={href} onClick={onPick} aria-current={current === name ? 'page' : undefined}
          className={dock ? 'dock-link' : (vertical ? 'rounded-lg px-3 py-2.5 text-[15px] ' : 'nav-link rounded-md px-3 py-1.5 text-sm ') +
            'font-medium transition-colors ' + (current === name ? 'bg-white/[.07] text-white' : 'text-zinc-400 hover:text-white')}>
          {dock && <Icon size={21} strokeWidth={current === name ? 2.4 : 1.8} />}
          {name === 'News' ? <><span className="modern:hidden">News</span><span className="hidden modern:inline">Schedule</span></> : name}
          {!vertical && current === name && <motion.i layoutId={dock ? 'dock-mark' : 'nav-mark'} className="nav-mark hidden" transition={{ type: 'spring', stiffness: 460, damping: 36 }} />}
        </Link>
      ))}
    </nav>
  )
}

function NavLinksWithParams(props) {
  const sp = useSearchParams()
  return <NavLinks {...props} sp={sp} />
}

function RecentEpisodes() {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const box = useRef(null)
  const button = useRef(null)
  const pathname = usePathname()
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false) }
    const escape = (e) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus() } }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  return (
    <div ref={box} className="relative hidden modern:block" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
      <button ref={button} type="button" title="Watch history" aria-label="Watch history" aria-expanded={open}
        onClick={() => { setItems(getHistory().slice(0, 8)); setOpen(!open) }} className="nav-action flex items-center justify-center text-zinc-300">
        <History />
      </button>
      {open && <section aria-label="Watch history" className="menu-panel fixed inset-x-3 top-[calc(var(--banner-h,0px)+var(--nav-h))] max-h-[65vh] overflow-auto rounded-lg p-2 sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80">
        <h2 className="px-2 py-3 font-bold">Watch history</h2>
        {items.length ? items.map((item, i) => (
          <Link key={i} onClick={() => setOpen(false)} href={watchHref(item.id, item.ep, item.lang, item.mal)}
            className="flex items-center gap-3 rounded p-2 hover:bg-white/[.06]">
            {item.cover && <img className="h-14 w-10 rounded object-cover" src={item.cover} referrerPolicy="no-referrer" alt="" />}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{item.title}</span>
              <span className="text-xs text-zinc-500">Episode {item.ep} · {item.lang === 'dub' ? 'Dub' : 'Sub'}</span>
            </span>
            <Play size={15} />
          </Link>
        )) : <p className="px-2 pb-3 text-sm text-zinc-400">Your recently watched episodes will appear here.</p>}
      </section>}
    </div>
  )
}

export default function Navbar() {
  const router = useRouter()
  const pathname = usePathname()
  const modern = useModern()
  const [scrolled, setScrolled] = useState(false)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)      // mobile search bar
  const [drawer, setDrawer] = useState(false)  // mobile menu
  const [sugg, setSugg] = useState([])
  const [settled, setSettled] = useState('') // the query the current suggestions belong to
  const [busy, setBusy] = useState(false)
  const [focus, setFocus] = useState(false)
  const [rolling, setRolling] = useState(false)
  const box = useRef(null)
  const input = useRef(null)

  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 8)
    f(); window.addEventListener('scroll', f, { passive: true })
    return () => window.removeEventListener('scroll', f)
  }, [])

  // Ctrl/⌘+K or "/" jumps to the search box (not while typing somewhere else)
  useEffect(() => {
    const h = (e) => {
      if (e.key === 'Escape') { setDrawer(false); setOpen(false); setFocus(false); input.current?.blur(); return }
      const tag = (e.target && e.target.tagName) || ''
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable)
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing)) {
        e.preventDefault(); setOpen(true)
        setTimeout(() => input.current && input.current.focus(), 0)
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  // Leaving for another page: close the box AND clear what was typed, so coming back never shows a stale
  // query with an empty "No results" panel. (Staying on /search keeps the text, it's the current search.)
  useEffect(() => {
    setFocus(false); setOpen(false); setDrawer(false); setSugg([]); setSettled('')
    if (!pathname.startsWith('/search')) setQ('')
  }, [pathname])

  // Suggestions for whatever is in the box. Also re-runs when the box is focused again, so a query that is
  // still there (e.g. after navigating) is searched again instead of showing a stale/empty list.
  useEffect(() => {
    const t = q.trim()
    if (t.length < 2) { setSugg([]); setSettled(''); setBusy(false); return }
    if (!focus) { setBusy(false); return }
    setBusy(true)
    const ac = new AbortController()
    const id = setTimeout(() => {
      api.search({ q: t, page: 1, quick: true }, ac.signal)
        .then((d) => { setSugg((d.results || []).slice(0, 6)); setSettled(t); setBusy(false) })
        .catch((e) => { if (e.name !== 'AbortError') { setSugg([]); setSettled(''); setBusy(false) } })
    }, 320)
    return () => { clearTimeout(id); ac.abort() }
  }, [q, focus])

  useEffect(() => {
    const h = (e) => { if (box.current && !box.current.contains(e.target)) setFocus(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  const submit = (e) => {
    e.preventDefault()
    const t = q.trim()
    if (!t) return
    setFocus(false); setOpen(false)
    router.push('/search/?q=' + encodeURIComponent(t))
  }

  // "Random anime": a random title from a random page of the popular list
  const random = () => {
    if (rolling) return
    setRolling(true)
    const page = 1 + Math.floor(Math.random() * 12)
    api.search({ sort: 'POPULARITY_DESC', page })
      .then((d) => {
        const list = (d.results || []).filter((a) => a.id || a.malId)
        if (list.length) router.push(animeHref(list[Math.floor(Math.random() * list.length)]))
      })
      .catch(() => {})
      .finally(() => setRolling(false))
  }

  const iconBtn = 'nav-action flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[.07] bg-white/[.04] text-zinc-300 transition hover:bg-white/10 hover:text-white'

  return (
    <>
      <Suspense fallback={<NavLinks dock pathname={pathname} />}>
        <NavLinksWithParams dock pathname={pathname} />
      </Suspense>
      <header style={{ top: 'var(--banner-h, 0px)' }}
        className={'fixed inset-x-0 z-50 border-b transition-colors duration-200 ' + (scrolled ? 'border-white/[.06] bg-ink/95 backdrop-blur-md' : 'border-transparent bg-ink')}>
        <div className="mx-auto flex h-[var(--nav-h,3.5rem)] max-w-[1600px] items-center gap-3 px-3 sm:px-6 masthead">
          <button onClick={() => setDrawer(true)} aria-label="Open menu" className={iconBtn + ' lg:hidden modern:hidden'}><Menu size={18} /></button>
          <Link href="/" className="shrink-0" aria-label="ThyAnime home"><Wordmark size={30} /></Link>
          <div className="ml-3 hidden lg:block">
            <Suspense fallback={<NavLinks pathname={pathname} />}>
              <NavLinksWithParams pathname={pathname} />
            </Suspense>
          </div>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2 lg:ml-6 lg:flex-1 lg:justify-end nav-tools">
            <div ref={box} className={'nav-search ' + (open ? 'fixed inset-x-3 top-[calc(var(--banner-h,0px)+0.5rem)] z-50 md:relative md:inset-auto md:top-auto md:w-full md:max-w-md modern:max-md:top-[calc(var(--banner-h,0px)+.65rem)] modern:min-w-0' : 'relative hidden w-full max-w-md md:block modern:min-w-0')}>
              <form onSubmit={submit}
                className={'flex h-9 items-center gap-2 rounded-lg border bg-white/[.04] px-3 transition ' + (focus ? 'border-blossom-500/60 bg-white/[.06]' : 'border-white/[.07]')}>
                <Search size={15} className="shrink-0 text-zinc-500" />
                <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => { setFocus(true); api.warmSearch() }}
                  placeholder="Search anime" autoComplete="off" aria-label="Search anime"
                  className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-zinc-500 modern:max-md:text-base" />
                {busy ? <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-blossom-500 border-t-transparent" />
                  : !focus && !open ? <kbd className="k hidden md:inline-flex">Ctrl K</kbd> : null}
                {open ? <button type="button" onClick={() => { setOpen(false); setFocus(false) }} aria-label="Close search" className="md:hidden modern:p-2"><X size={16} /></button> : null}
              </form>
              <AnimatePresence>
                {focus && q.trim().length >= 2 && (sugg.length > 0 || settled === q.trim()) ? (
                  <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.14 }}
                    className="menu-panel absolute left-0 right-0 mt-2 overflow-hidden rounded-xl shadow-2xl shadow-black/60">
                    {sugg.length === 0 ? <p className="p-4 text-sm text-zinc-400">No results.</p> : sugg.map((a, k) => (
                      <Link key={(a.id || a.malId) + '-' + k} href={animeHref(a)} className="flex items-center gap-3 px-3 py-2 transition hover:bg-white/[.06]">
                        <img src={a.cover} alt="" referrerPolicy="no-referrer" className="h-14 w-10 shrink-0 rounded object-cover" />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">{a.title}</span>
                          <span className="block text-xs text-zinc-500">{[a.format && a.format.replace('_', ' '), a.year, a.episodes && a.episodes + ' eps'].filter(Boolean).join(' · ')}</span>
                        </span>
                      </Link>
                    ))}
                    {sugg.length > 0 ? (
                      <button onClick={submit} className="w-full border-t border-white/[.07] p-2.5 text-center text-sm font-medium text-blossom-400 transition hover:bg-white/[.04]">View all results</button>
                    ) : null}
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
            {!open ? <button onClick={() => { setOpen(true); requestAnimationFrame(() => input.current?.focus()) }} aria-label="Search" className={iconBtn + ' md:hidden'}><Search size={17} /></button> : null}
            {modern ? <Online /> : null}
            <button onClick={random} aria-label="Random anime" title="Random anime" className={iconBtn + ' random-pick'}>
              {rolling ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-blossom-500 border-t-transparent" /> : <Shuffle size={16} />}
            </button>
            <RecentEpisodes />
            <UserMenu />
          </div>
        </div>
      </header>

      {/* mobile menu */}
      <AnimatePresence>
        {drawer ? (
          <>
            <motion.div key="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)}
              className="fixed inset-0 z-[300] bg-black/60 lg:hidden" />
            <motion.aside key="drawer" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'tween', duration: 0.2 }}
              className="panel fixed inset-y-0 left-0 z-[301] flex w-72 max-w-[85vw] flex-col gap-4 p-4 lg:hidden">
              <div className="flex items-center justify-between">
                <Wordmark size={28} />
                <button onClick={() => setDrawer(false)} aria-label="Close menu" className={iconBtn}><X size={17} /></button>
              </div>
              <Suspense fallback={<NavLinks pathname={pathname} vertical onPick={() => setDrawer(false)} />}>
                <NavLinksWithParams pathname={pathname} vertical onPick={() => setDrawer(false)} />
              </Suspense>
              <div className="mt-auto border-t border-white/[.06] pt-3">
                <Link href="/settings/" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium text-zinc-400 hover:text-white">
                  <Settings size={19} className="hidden modern:block" />Settings
                </Link>
              </div>
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>
    </>
  )
}
