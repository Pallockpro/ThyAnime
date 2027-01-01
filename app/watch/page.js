'use client'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, ArrowLeft, Server, AlertTriangle, Search, Captions, Mic, Play, Star, CalendarClock } from 'lucide-react'
import { api, animeHref, fmtScore, isSingleEpisode, pushHistory, resumeAt, setLang, singleLabel, STATUS_LABEL, watchHref, splitEpisodes, airedUpTo, upcomingEpisode, releaseAt, airText, untilText } from '../../lib/api'
import { useNow } from '../../lib/useNow'
import { SERVERS, buildEmbed, getSessionServer, setSessionServer } from '../../lib/servers'
import { useAuth } from '../../components/AuthProvider'
import { useServerStatus } from '../../lib/useServerStatus'
import SeasonPicker, { useSeasons } from '../../components/SeasonPicker'
import Logo from '../../components/Logo'
import Watch from '../../components/modern/Watch'
import { useModern } from '../../lib/useAppearance'

function WatchInner() {
  const modern = useModern()
  const router = useRouter()
  const sp = useSearchParams()
  const id = parseInt(sp.get('id') || '0', 10) || 0
  const malParam = parseInt(sp.get('mal') || '0', 10) || 0
  const ep = Math.max(1, parseInt(sp.get('ep') || '1', 10) || 1)
  const lang = sp.get('lang') === 'dub' ? 'dub' : 'sub'
  const [a, setA] = useState(null)
  const [epd, setEpd] = useState(null) // { episodes (out now), upcoming (not aired yet) }
  const [epsDone, setEpsDone] = useState(false)
  const [tried, setTried] = useState('') // "try playing it anyway" on an episode that hasn't aired yet
  const [loaded, setLoaded] = useState(false)
  const { settings } = useAuth()
  const [sess, setSess] = useState('') // server picked in the player this session (does not change the saved default)
  const [filter, setFilter] = useState('') // episode list filter (number or title)
  const up = useServerStatus() // liveness of servers that can be probed (your own server)
  const seasons = useSeasons(a) // every season of this title (prequels / sequels), when it has more than one
  const cur = useRef(null)
  const mal = malParam || (a && a.malId) || 0 // MAL id may only become known once metadata loads

  // metadata + episode list (the player below does NOT wait for these)
  useEffect(() => {
    if (!id && !malParam) return
    const ac = new AbortController()
    setEpsDone(false)
    setEpd(null)
    api.anime({ id: id || undefined, mal: malParam || undefined }, ac.signal)
      .then((d) => { setA(d); return api.episodes(d, ac.signal) })
      .then((d) => { setEpd(d); setEpsDone(true) })
      .catch((e) => { if (e.name !== 'AbortError') setEpsDone(true) })
    return () => ac.abort()
  }, [id, malParam])

  // Episodes out now / still to come. The clock moves an episode over the moment it airs (every second while you're
  // looking at its countdown); the lists themselves only change when that happens.
  // (Until the list arrives — it can take a few seconds — the anime's details already say whether this one is out.)
  const waiting = epd ? !!(epd.upcoming && epd.upcoming.some((u) => u.number === ep)) : !!upcomingEpisode(a, ep)
  const now = useNow(waiting ? 1000 : 30000, waiting || !!(epd && epd.upcoming && epd.upcoming.length))
  const cut = airedUpTo(epd, now)
  const { released: eps, upcoming } = useMemo(() => splitEpisodes(epd, now), [epd, cut]) // eslint-disable-line react-hooks/exhaustive-deps

  // which servers are reachable? (only matters for your own Yozora server; the other servers are third-party)
  useEffect(() => {
    setSess(getSessionServer())
  }, [])

  const params = { id, mal, ep, lang }
  const avail = SERVERS.filter((s) => buildEmbed(s, params))
  // A failed health check (slow connection) doesn't take away a Yozora player that is plainly working: it reports every
  // few seconds while it plays. Swapping it out would drop you out of fullscreen for nothing.
  const shown = useRef(null) // { key, src, ident, srv }: the iframe on screen
  const heard = useRef({ key: '', at: 0 }) // when that iframe's player last said anything
  const onScreen = shown.current
  const talking = !!onScreen && heard.current.key === onScreen.key && Date.now() - heard.current.at < 45000
  const isUp = (s) => up[s.key] !== false || (talking && onScreen.srv === s.key)
  const usable = avail.filter(isUp)
  const wanted = sp.get('srv') || sess || settings.server
  const server = usable.find((s) => s.key === wanted) || usable[0] || avail[0] || null
  // Yozora (own server) starts where you left off: the spot the player asked for when it switched episode / language
  // itself, otherwise the one saved in "continue watching" (so it also resumes on another device). Worked out once per
  // episode, so saving new progress never reloads the player.
  const frame = useRef(null)
  const asked = useRef(null) // { ep, lang, t, at } from the player's last 'thyanime-go'
  const start = useRef({ k: '', t: 0 })
  const startKey = (server ? server.key : '') + '-' + (id || 'm' + malParam) + '-' + ep + '-' + lang
  if (start.current.k !== startKey) {
    const q = asked.current
    const t = !server || !server.own ? 0
      : q && q.ep === ep && q.lang === lang && Date.now() - q.at < 15000 ? q.t
      : resumeAt(id, malParam, ep)
    start.current = { k: startKey, t }
  }
  const base = server ? buildEmbed(server, params) : null
  const src = base && start.current.t > 5 ? base + (base.includes('?') ? '&' : '?') + 't=' + start.current.t : base

  // While fullscreen the player switches episode inside itself ('thyanime-episode') — reloading it would drop out of
  // fullscreen. The address follows, but that iframe keeps its element and src ("pinned") for as long as the address
  // shows the episode it is playing. `gen` makes sure any other episode the site opens later gets a fresh iframe.
  // Until the address has caught up (`here`), the page can still re-render with the episode it showed before — the
  // airing clock, a server check or the account sync all do that. Those renders keep the same iframe too (`via`: the
  // addresses it went through); otherwise it would be rebuilt at the old episode and drop out of fullscreen.
  const gen = useRef(0)
  const pin = useRef(null) // { ep, lang, ident, key, src, via: ['3-sub', …], here }
  const ident = (server ? server.key : '') + '-' + (id || 'm' + malParam)
  const P = pin.current
  const pinned = P && P.ident === ident && ((P.ep === ep && P.lang === lang) || (!P.here && P.via.includes(ep + '-' + lang))) ? P : null
  const frameKey = pinned ? pinned.key : (server ? server.key : '') + '-' + id + '-' + mal + '-' + ep + '-' + lang + '#' + gen.current
  const frameSrc = pinned ? pinned.src : src
  // This episode hasn't aired yet → say when it does instead of opening a player with nothing to play. (Not when the
  // player already switched to it by itself, and not after "try playing it anyway".)
  const upEp = (epd ? upcoming.find((u) => u.number === ep) : upcomingEpisode(a, ep, now)) || null
  const gateKey = (id || 'm' + malParam) + '-' + ep
  const gate = !!upEp && !pinned && tried !== gateKey
  shown.current = { key: frameKey, src: frameSrc, ident, srv: server ? server.key : '' }
  // The pin belongs to that one iframe. Once the page shows anything else (another episode, or another server because
  // Yozora looked down), drop it, so the next Yozora iframe opens the episode in the address and not the one the pinned
  // iframe was first loaded with. (While the address is still on its way there, an address the iframe went through
  // doesn't count as "anything else".)
  useEffect(() => {
    const p = pin.current
    if (!p) return
    if (p.ident === ident && p.ep === ep && p.lang === lang) p.here = true
    else if (p.here || p.ident !== ident || !p.via.includes(ep + '-' + lang)) pin.current = null
  }, [ep, lang, ident])
  // kept a working player despite a failed check → look again shortly, in case it has really stopped
  const [, recheck] = useState(0)
  const kept = !!server && up[server.key] === false
  useEffect(() => {
    if (!kept) return
    const t = setTimeout(() => recheck((n) => n + 1), 15000)
    return () => clearTimeout(t)
  })

  // ── link with the Yozora player (see /docs on the server → "Keeping your page in step") ──
  // The player says 'thyanime-ready'; we answer 'thyanime-host', and from then on it reports where you are
  // ('thyanime-progress') and hands its own episode / language switches to this page ('thyanime-go') — or, in fullscreen,
  // makes them itself and says so ('thyanime-episode') — so the address, the episode list and "Continue watching" follow it.
  const live = useRef({})
  live.current = { a, id, malParam, mal, ep, lang, aniId: id || (a && a.id) || 0, own: !!(server && server.own), srv: sp.get('srv') }
  const spot = useRef(null) // { entry, synced }: the last position the player reported, and whether the account has it
  const lastSync = useRef(0)
  const saveSpot = (s, sync) => {
    pushHistory(s.entry, sync) // this browser every time, the account at most every 30 s (or on pause / leaving)
    if (sync) { lastSync.current = Date.now(); s.synced = true }
  }
  const onMsg = useRef(null)
  onMsg.current = (e) => {
    const L = live.current, d = e.data
    if (!L.own || !d || typeof d !== 'object' || !frame.current || e.source !== frame.current.contentWindow) return
    if (L.aniId && d.id && d.id !== L.aniId) return
    heard.current = { key: shown.current.key, at: Date.now() }
    if (d.type === 'thyanime-ready') {
      e.source.postMessage({ type: 'thyanime-host', v: 1, nav: true }, e.origin || '*')
    } else if (d.type === 'thyanime-progress') {
      if (d.ep !== L.ep || d.lang !== L.lang) return // an older page in the frame saying goodbye
      const A = L.a
      if (!A || (L.id ? A.id !== L.id : A.malId !== L.malParam)) return // this anime's details haven't loaded yet
      const t = Math.max(0, Math.floor(+d.t || 0)), dur = Math.max(0, Math.floor(+d.d || 0))
      const s = { entry: { id: L.id || A.id || undefined, mal: L.mal || undefined, ep: L.ep, lang: L.lang, title: A.title, cover: A.cover, t, d: dur || undefined }, synced: false }
      spot.current = s
      const now = Date.now()
      saveSpot(s, d.flush ? now - lastSync.current > 2000 : now - lastSync.current > 30000)
    } else if (d.type === 'thyanime-go') {
      const n = Math.floor(+d.ep), l = d.lang === 'dub' ? 'dub' : 'sub'
      if (!(n >= 1) || (n === L.ep && l === L.lang)) return
      asked.current = { ep: n, lang: l, t: Math.max(0, Math.floor(+d.t || 0)), at: Date.now() }
      if (l !== L.lang) setLang(l)
      router.push(watchHref(L.aniId, n, l, L.mal) + (L.srv ? '&srv=' + encodeURIComponent(L.srv) : ''))
    } else if (d.type === 'thyanime-episode') {
      // already playing it (switched in place, fullscreen): follow along without touching the iframe
      const n = Math.floor(+d.ep), l = d.lang === 'dub' ? 'dub' : 'sub'
      const S = shown.current, p = pin.current
      const moving = !!p && !p.here && p.ident === S.ident // an earlier switch the address hasn't caught up with yet
      if (!(n >= 1) || (n === L.ep && l === L.lang && !moving)) return
      const via = (moving ? p.via.concat(p.ep + '-' + p.lang) : []).concat(L.ep + '-' + L.lang)
      pin.current = { ep: n, lang: l, ident: S.ident, key: S.key, src: S.src, via, here: false }
      gen.current++
      if (l !== L.lang) setLang(l)
      // The address changes in place (Next.js follows history.pushState): nothing to download first, no jump to the top
      // of the page. router.push would fetch the page's data before it moved, and on a slow connection that leaves a
      // window of seconds in which the page still shows the old episode.
      const href = watchHref(L.aniId, n, l, L.mal) + (L.srv ? '&srv=' + encodeURIComponent(L.srv) : '')
      try { window.history.pushState(null, '', (process.env.NEXT_PUBLIC_BASE_PATH || '') + href) } catch (err) { router.push(href) }
    }
  }
  useEffect(() => {
    const h = (e) => onMsg.current && onMsg.current(e)
    // leaving the page / the tab: make sure the account has the latest spot
    const flush = () => { const s = spot.current; if (s && !s.synced) saveSpot(s, true) }
    const vis = () => { if (document.visibilityState === 'hidden') flush() }
    window.addEventListener('message', h)
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', vis)
    return () => { window.removeEventListener('message', h); window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', vis); flush() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // another anime in the same page: give the account the old one's last spot. (A new episode of the same anime needs
  // nothing: "continue watching" keeps one entry per anime, and it is about to move on to the new episode.)
  useEffect(() => () => { const s = spot.current; if (s && !s.synced) saveSpot(s, true); spot.current = null }, [id, malParam]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { spot.current = null }, [ep, lang])
  const hello = () => {
    // in case the player's hello came before this page was listening
    try { if (server && server.own && frame.current && frame.current.contentWindow) frame.current.contentWindow.postMessage({ type: 'thyanime-host', v: 1, nav: true }, '*') } catch (err) {}
  }

  useEffect(() => { setLoaded(false) }, [frameKey, gate]) // a new iframe is loading (not when the player switched in place)
  useEffect(() => {
    if (a) {
      // an episode that hasn't aired yet doesn't go into "continue watching"
      if (!gate) pushHistory({ id: id || a.id || undefined, mal: mal || undefined, ep, lang, title: a.title, cover: a.cover })
      const e = eps.find((x) => x.number === ep)
      document.title = isSingleEpisode(a, eps) ? a.title + ' — ThyAnime' : a.title + ' · EP ' + ep + (e && e.title && e.title !== 'Episode ' + ep ? ' — ' + e.title : '') + ' — ThyAnime'
    }
  }, [a, eps, ep, lang, id, mal, gate])
  // bring the current episode into view inside its list (not the page: on phones that would scroll the player away)
  useEffect(() => {
    const el = cur.current, box = el && el.closest('.dd-scroll')
    if (!box) return
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top
    if (top < 0 || top + el.offsetHeight > box.clientHeight) box.scrollBy({ top: top - (box.clientHeight - el.offsetHeight) / 2, behavior: 'smooth' })
  }, [eps, ep])

  if (!id && !malParam) return <div className="pt-24 text-center text-zinc-400">No anime selected. <Link href="/" className="text-blossom-400">Go home</Link></div>

  const total = eps.length || (a && a.episodes) || 0
  const single = isSingleEpisode(a, eps) // movie / one-episode title → no episode list, no Prev/Next
  const e = eps.find((x) => x.number === ep)
  const aniId = id || (a && a.id) || 0
  const go = (n, l) => router.push(watchHref(aniId, n, l || lang, mal))
  const pick = (k) => { setSessionServer(k); setSess(k); if (sp.get('srv')) router.replace(watchHref(aniId, ep, lang, mal)) }
  const pill = 'flex items-center gap-1 rounded-lg border border-white/[.07] bg-white/[.04] px-3 py-2 text-sm font-medium transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30'
  const fq = filter.trim().toLowerCase()
  const match = (x) => String(x.number) === fq || String(x.number).startsWith(fq) || (x.title || '').toLowerCase().includes(fq)
  const shownEps = fq ? eps.filter(match) : eps
  const shownUp = fq ? upcoming.filter(match) : upcoming
  const nextUp = upcoming.find((u) => u.number === ep + 1) || null
  const latest = eps.length ? eps[eps.length - 1].number : 0
  const upAt = releaseAt(upEp)
  const movie = single && !!a && a.format === 'MOVIE'

  const player = src ? (
    <>
      {!loaded ? (
        <div className="shimmer absolute inset-0 flex items-center justify-center">
          {modern ? <Logo size={56} className="splash-mark" /> : <span className="h-10 w-10 animate-spin rounded-full border-4 border-blossom-500 border-t-transparent" />}
        </div>
      ) : null}
      {/* No sandbox attribute on purpose: MegaPlay (and most embed players) refuse sandboxed iframes. */}
      <iframe ref={frame} key={frameKey} src={frameSrc} onLoad={() => { setLoaded(true); hello() }}
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen
        className="absolute inset-0 h-full w-full border-0" title="Player" />
    </>
  ) : (
    <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-zinc-400">No streaming server can play this title (no usable AniList / MAL id).</div>
  )

  if (modern) return (
    <Watch a={a} e={e} ep={ep} lang={lang} pickLang={(l) => { setLang(l); go(ep, l) }} go={go} single={single} total={total} nextUp={nextUp} now={now}
      gate={gate} upEp={upEp} latest={latest} force={() => setTried(gateKey)}
      avail={avail} isUp={isUp} server={server} pick={pick} seasons={seasons} aniId={aniId} mal={mal}
      list={shownEps} listUp={shownUp} empty={!eps.length && !upcoming.length} listDone={epsDone} filter={filter} setFilter={setFilter} current={cur}>
      {player}
    </Watch>
  )

  return (
    <div className="mx-auto max-w-[1600px] px-3 pb-6 pt-4 sm:px-6">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Link href={a ? animeHref(a) : '/'} className="flex min-w-0 items-center gap-2 text-sm text-zinc-400 transition hover:text-white"><ArrowLeft size={15} className="shrink-0" /> <span className="truncate">{a ? a.title : 'Back'}</span></Link>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}
            className="on-media relative aspect-video w-full overflow-hidden rounded-xl bg-black ring-1 ring-white/[.06]">
            {gate ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center">
                {a && (a.banner || a.cover) ? <img src={a.banner || a.cover} alt="" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-20 blur-md" /> : null}
                <div className="relative flex flex-col items-center gap-2">
                  <span className="mb-1 flex h-14 w-14 items-center justify-center rounded-full bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/30"><CalendarClock size={28} /></span>
                  <p className="text-lg font-bold sm:text-2xl">{movie ? 'This movie isn’t out yet' : single ? 'This hasn’t aired yet' : 'Episode ' + ep + ' hasn’t aired yet'}</p>
                  <p className="text-sm text-zinc-300">{upAt ? (movie ? 'It comes out ' : 'It airs ') + airText(upEp) + '.' : 'No release date has been announced yet.'}</p>
                  {upEp.airingAt ? <p className="mt-1 text-3xl font-extrabold tabular-nums text-amber-200 sm:text-5xl" aria-label="Time until it airs">{untilText(upAt - now, true)}</p> : null}
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {latest ? (
                      <button onClick={() => go(latest)} className="flex items-center gap-2 rounded-lg bg-blossom-500 px-4 py-2 text-sm font-semibold text-on-accent transition hover:bg-blossom-600">
                        <Play size={15} className="fill-current" /> Watch EP {latest} (latest)
                      </button>
                    ) : null}
                    <button onClick={() => setTried(gateKey)} className="rounded-lg border border-white/[.08] bg-white/[.04] px-4 py-2 text-sm font-medium text-zinc-300 transition hover:bg-white/10">Try playing it anyway</button>
                  </div>
                </div>
              </div>
            ) : player}
          </motion.div>

          {avail.length > 0 && !gate ? (
            <div className="panel mt-3 flex flex-wrap items-center gap-2 rounded-xl p-3 text-sm">
              <span className="mr-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-500"><Server size={14} /> Server</span>
              {avail.map((s) => {
                const down = !isUp(s)
                const on = server && server.key === s.key
                return (
                  <button key={s.key} aria-disabled={down} aria-pressed={on} onClick={() => { if (!down) pick(s.key) }}
                    title={down ? s.name + ' is down right now — try another server.' : undefined}
                    className={'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition ' + (down ? 'cursor-not-allowed bg-red-500/15 text-red-300 ring-1 ring-red-500/60' : on ? 'bg-blossom-500 text-on-accent' : 'border border-white/[.07] bg-white/[.03] text-zinc-300 hover:bg-white/10')}>
                    {down ? <AlertTriangle size={14} className="shrink-0" /> : null}
                    {s.name}{down ? ' · server down' : ''}
                  </button>
                )
              })}
              <span className="ml-auto text-xs text-zinc-500">Video not loading? Try another server.</span>
              {avail.some((s) => !isUp(s)) ? (
                <p role="alert" className="flex w-full items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  <AlertTriangle size={14} className="shrink-0" /> The Yozora server isn’t responding right now. We switched you to another server — it will come back automatically when it’s up.
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold sm:text-xl">{single ? (a ? a.title : 'Loading…') : <><span className="text-blossom-400">EP {ep}</span>{e && e.title && e.title !== 'Episode ' + ep ? ' · ' + e.title : a ? ' · ' + a.title : ''}</>}</h1>
              <p className="truncate text-sm text-zinc-500">{single ? singleLabel(a) : a ? a.title : ''}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex rounded-lg border border-white/[.07] bg-white/[.03] p-0.5">
                {['sub', 'dub'].map((l) => (
                  <button key={l} onClick={() => { setLang(l); go(ep, l) }} aria-pressed={lang === l} className={'relative flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold uppercase transition ' + (lang === l ? 'text-on-accent' : 'text-zinc-400 hover:text-white')}>
                    {lang === l ? <motion.span layoutId="wlang" className="absolute inset-0 rounded-md bg-blossom-500" transition={{ type: 'spring', stiffness: 420, damping: 34 }} /> : null}
                    <span className="relative">{l === 'sub' ? <Captions size={14} /> : <Mic size={14} />}</span><span className="relative">{l}</span>
                  </button>
                ))}
              </div>
              {single ? null : (
                <>
                  <button className={pill} disabled={ep <= 1} onClick={() => go(ep - 1)}><ChevronLeft size={16} /> Prev</button>
                  <button className={pill} disabled={total ? ep >= total && !nextUp : false} onClick={() => go(ep + 1)}
                    title={nextUp ? 'EP ' + nextUp.number + ' hasn’t aired yet' + (releaseAt(nextUp) ? ' — it airs ' + airText(nextUp) : '') : undefined}>Next <ChevronRight size={16} /></button>
                </>
              )}
            </div>
          </div>
          {/* on the newest episode: when the next one airs */}
          {nextUp && !gate && !single ? (
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-emerald-400/20 bg-emerald-400/[.07] px-3 py-2 text-xs font-medium text-emerald-300">
              <CalendarClock size={14} className="shrink-0" /> Episode {nextUp.number} hasn’t aired yet{releaseAt(nextUp) ? ' — it airs ' + airText(nextUp) : ''}
              {nextUp.airingAt ? <span className="rounded bg-emerald-400/15 px-1.5 py-px font-semibold tabular-nums">in {untilText(releaseAt(nextUp) - now)}</span> : null}
            </p>
          ) : null}
          {/* movie / single episode → the title's synopsis; otherwise the episode's own description */}
          {single
            ? (a && a.description ? <p className="panel mt-4 rounded-xl p-4 text-sm leading-relaxed text-zinc-400">{a.description}</p> : null)
            : (e && e.description ? <p className="panel mt-4 rounded-xl p-4 text-sm leading-relaxed text-zinc-400">{e.description}</p> : null)}
          {/* series → a compact "about" card linking back to the details page */}
          {!single && a ? (
            <Link href={animeHref(a)} className="panel group mt-4 flex gap-4 rounded-xl p-3 transition hover:border-white/[.12] sm:p-4">
              {a.cover ? <img src={a.cover} alt="" referrerPolicy="no-referrer" className="aspect-[2/3] w-20 shrink-0 self-start rounded-lg object-cover ring-1 ring-white/10 sm:w-24" /> : null}
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Now watching</span>
                <span className="mt-0.5 block truncate text-base font-bold text-zinc-100 transition-colors group-hover:text-blossom-400">{a.title}</span>
                <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
                  {[a.format ? a.format.replace('_', ' ') : null, a.year, total ? (a.episodes > total ? total + ' of ' + a.episodes + ' eps out' : total + ' eps') : null, STATUS_LABEL[a.status]].filter(Boolean).map((x) => (
                    <span key={x} className="rounded border border-white/[.08] bg-white/[.04] px-1.5 py-0.5">{x}</span>
                  ))}
                  {a.score ? <span className="flex items-center gap-1 rounded border border-white/[.08] bg-white/[.04] px-1.5 py-0.5"><Star size={10} className="fill-amber-400 text-amber-400" />{fmtScore(a.score)}</span> : null}
                </span>
                {a.description ? <span className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-zinc-400 sm:line-clamp-3">{a.description}</span> : null}
              </span>
              <ChevronRight size={18} className="hidden shrink-0 self-center text-zinc-500 transition group-hover:translate-x-0.5 group-hover:text-white sm:block" />
            </Link>
          ) : null}
        </div>

        {single ? (
          // movie / single episode → poster card in the spot where the episode list normally sits
          <aside className="panel self-start overflow-hidden rounded-xl">
            {a ? (
              <Link href={animeHref(a)} className="group block">
                <div className="relative aspect-[2/3] w-full bg-plum">
                  {a.cover ? <img src={a.cover} alt={a.title} referrerPolicy="no-referrer" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" /> : null}
                  <div className="on-media absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-4 pt-16">
                    <p className="line-clamp-2 text-lg font-bold leading-snug">{a.title}</p>
                    <p className="mt-1 text-xs text-zinc-300">
                      {[singleLabel(a), a.year, a.duration ? a.duration + ' min' : '', a.score ? '★ ' + fmtScore(a.score) : ''].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>
              </Link>
            ) : <div className="shimmer aspect-[2/3] w-full" />}
            {seasons && a ? <SeasonPicker a={a} list={seasons} lang={lang} className="border-t border-white/[.06]" /> : null}
          </aside>
        ) : <aside className="panel flex max-h-[78vh] flex-col overflow-hidden rounded-xl">
          {seasons && a ? <SeasonPicker a={a} list={seasons} lang={lang} className="shrink-0 border-b border-white/[.06]" /> : null}
          <div className="flex items-center gap-2 border-b border-white/[.06] p-2.5">
            <span className="shrink-0 rounded-md bg-white/[.06] px-2 py-1.5 text-xs font-bold tabular-nums text-zinc-300">{total ? 'EP 1–' + total : 'Episodes'}</span>
            <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md border border-white/[.07] bg-white/[.03] px-2.5 focus-within:border-blossom-500/60">
              <Search size={14} className="shrink-0 text-zinc-500" />
              <input value={filter} onChange={(ev) => setFilter(ev.target.value)} placeholder="Filter episodes…" aria-label="Filter episodes"
                className="w-full min-w-0 bg-transparent text-xs outline-none placeholder:text-zinc-500" />
            </label>
          </div>
          <div className="dd-scroll flex-1 space-y-1 overflow-y-auto p-2">
            {(eps.length || upcoming.length) && !shownEps.length && !shownUp.length ? <p className="p-4 text-center text-sm text-zinc-500">No episode matches “{filter}”.</p> : null}
            {eps.length === 0 && upcoming.length === 0 ? (epsDone
              ? <p className="p-4 text-sm text-zinc-500">No episode list available for this title. Use Prev / Next to move between episodes.</p>
              : Array.from({ length: 8 }).map((_, i) => <div key={i} className="shimmer h-16 rounded-lg" />)) : shownEps.map((x) => {
              const on = x.number === ep
              return (
                <Link key={x.number} ref={on ? cur : null} aria-current={on ? 'true' : undefined} href={watchHref(aniId, x.number, lang, mal)}
                  className={'flex items-center gap-3 rounded-lg p-1.5 transition ' + (on ? 'bg-blossom-500/15 ring-1 ring-blossom-500/50' : 'hover:bg-white/[.05]')}>
                  <div className="on-media relative h-14 w-24 shrink-0 overflow-hidden rounded-md bg-plum">
                    {x.thumbnail ? <img src={x.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : null}
                    {on ? <span className="absolute inset-0 flex items-center justify-center bg-black/55"><Play size={16} className="fill-white text-white" /></span> : null}
                    <span className="absolute bottom-0.5 left-0.5 rounded bg-black/75 px-1 text-[10px] font-bold">EP {x.number}</span>
                  </div>
                  <span className={'line-clamp-2 text-[13px] ' + (on ? 'font-semibold text-blossom-300' : 'text-zinc-300')}>{x.title}</span>
                </Link>
              )
            })}
            {/* still to come: not playable yet, just when they air */}
            {shownUp.map((x) => {
              const on = x.number === ep
              const at = releaseAt(x)
              return (
                <div key={'u' + x.number} ref={on ? cur : null} title="Not aired yet"
                  className={'flex cursor-default items-center gap-3 rounded-lg p-1.5 ' + (on ? 'bg-amber-400/10 ring-1 ring-amber-400/40' : 'opacity-60')}>
                  <div className="on-media relative flex h-14 w-24 shrink-0 items-center justify-center overflow-hidden rounded-md bg-plum text-zinc-500">
                    <CalendarClock size={18} />
                    <span className="absolute bottom-0.5 left-0.5 rounded bg-black/75 px-1 text-[10px] font-bold text-zinc-200">EP {x.number}</span>
                  </div>
                  <span className="min-w-0">
                    <span className="line-clamp-1 text-[13px] text-zinc-300">{x.title || 'Episode ' + x.number}</span>
                    <span className="block text-[11px] font-medium text-amber-300/90">Not aired yet{at ? ' · ' + (x.airingAt ? 'in ' + untilText(at - now) : airText(x)) : ''}</span>
                  </span>
                </div>
              )
            })}
          </div>
        </aside>}
      </div>
    </div>
  )
}

export default function WatchPage() {
  return <Suspense fallback={<div className="px-4 pt-4"><div className="shimmer aspect-video rounded-xl" /></div>}><WatchInner /></Suspense>
}
