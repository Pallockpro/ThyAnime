// ─────────────────────────────────────────────────────────────────────────────
// ThyAnime data layer — 100% client-side, no Yozora server required.
//
//   metadata : AniList (primary) → Kitsu → YumeList (your self-hosted API) → Jikan (MyAnimeList)
//   episodes : Kitsu → Jikan → YumeList → AniList streamingEpisodes → plain 1..N from the episode count
//   playback : iframe servers in lib/servers.js (MegaPlay, FilmU, optionally your own server)
//
// Every function returns the same normalised "card" shape no matter which provider answered:
//   { id (AniList id|null), malId, title, romaji, native, cover, banner, color, score (0-100),
//     format, year, status, episodes, duration, genres[], studios[], description, trailer, ... }
// ─────────────────────────────────────────────────────────────────────────────
import { yume } from './yumelist'
import { norm, words, buildLexicon, correctQuery, relatedFilters, titleScore, namesOf, rankMedia, sortMedia, rankCards } from './search'

const ANILIST = 'https://graphql.anilist.co'
const KITSU = 'https://kitsu.io/api/edge'
const JIKAN = 'https://api.jikan.moe/v4'
const KITSU_OPTS = { headers: { Accept: 'application/vnd.api+json' } }

const MIN = 60 * 1000

// ── small helpers ────────────────────────────────────────────────────────────
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const aborted = (signal) => !!(signal && signal.aborted)
const abortErr = () => { const e = new Error('Aborted'); e.name = 'AbortError'; return e }

const clean = (s) =>
  s
    ? String(s)
        .replace(/<br\s*\/?>/gi, ' ')
        .replace(/<[^>]+>/g, '')
        .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
        .replace(/\(Source:[^)]*\)/gi, '')
        .replace(/\[Written by [^\]]*\]/gi, '')
        .replace(/\s+/g, ' ')
        .trim()
    : ''

const qs = (o) =>
  Object.entries(o || {})
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v))
    .join('&')

/** fetch → JSON with a timeout. A caller abort and a timeout are both AbortErrors; callers check `signal.aborted`. */
async function http(url, opts = {}, signal, ms = 9000) {
  const ac = new AbortController()
  const onAbort = () => ac.abort()
  if (signal) { if (signal.aborted) ac.abort(); else signal.addEventListener('abort', onAbort) }
  const t = setTimeout(() => ac.abort(), ms)
  try {
    const r = await fetch(url, { ...opts, signal: ac.signal })
    if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e }
    return await r.json()
  } finally {
    clearTimeout(t)
    if (signal) signal.removeEventListener('abort', onAbort)
  }
}

// memory + sessionStorage cache so we stay well inside AniList (90/min) and Jikan (60/min) limits
const mem = new Map()
async function cached(key, ttl, fn) {
  const hit = mem.get(key)
  if (hit && hit.exp > Date.now()) return hit.v
  try {
    const raw = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('thy_c_' + key)
    if (raw) { const o = JSON.parse(raw); if (o.exp > Date.now()) { mem.set(key, o); return o.v } }
  } catch (e) {}
  return remember(key, ttl, await fn())
}
function remember(key, ttl, v) {
  const o = { exp: Date.now() + ttl, v }
  mem.set(key, o)
  try { sessionStorage.setItem('thy_c_' + key, JSON.stringify(o)) } catch (e) {}
  return v
}

/** Try each [name, fn] in order; return [name, value] from the first that succeeds. */
async function chain(steps, signal) {
  let last = null
  for (const [name, fn] of steps) {
    if (aborted(signal)) throw abortErr()
    try { return [name, await fn()] } catch (e) { if (aborted(signal)) throw abortErr(); last = e }
  }
  throw last || new Error('All data sources are unavailable right now.')
}

// ── data-source preference (Settings → Data source) ─────────────────────────
// 'auto' = the default order below. Picking one source puts it FIRST; the others stay as automatic fallbacks,
// so the site never goes blank just because the chosen source is having a bad day.
export const SOURCES = [
  { key: 'auto', name: 'Automatic', note: 'AniList → Kitsu → YumeList → Jikan, in that order (recommended).' },
  { key: 'anilist', name: 'AniList', note: 'Rich details, banners and trailers.' },
  { key: 'kitsu', name: 'Kitsu', note: 'Good episode titles and thumbnails.' },
  { key: 'yumelist', name: 'YumeList', note: 'Your self-hosted YumeList server. Works great as a backup.', needsSetup: true },
  { key: 'jikan', name: 'Jikan / MyAnimeList', note: 'MyAnimeList data (a bit slower).' },
]
export const SOURCE_KEYS = SOURCES.map((x) => x.key)
export const SOURCE_LABEL = { anilist: 'AniList', kitsu: 'Kitsu', yumelist: 'YumeList', jikan: 'Jikan (MyAnimeList)' }
export function getSource() {
  try { const v = localStorage.getItem('thy_source'); return SOURCE_KEYS.includes(v) ? v : 'auto' } catch (e) { return 'auto' }
}
export function setSource(v) { try { localStorage.setItem('thy_source', v && v !== 'auto' ? v : 'auto') } catch (e) {} }
/** Which provider the user expects data from (used for the "…is unavailable" notice). */
export function expectedProvider() {
  const pref = getSource()
  return pref !== 'auto' && (pref !== 'yumelist' || yume.enabled) ? pref : 'anilist'
}

/** Default order AniList → Kitsu → (YumeList, if configured) → Jikan, with the preferred source moved to the front. */
const sources = (anilist, kitsu, yumelist, jk) => {
  const all = [
    ['anilist', anilist],
    ['kitsu', kitsu],
    ...(yume.enabled ? [['yumelist', yumelist]] : []),
    ['jikan', jk],
  ]
  const pref = getSource()
  const first = all.find(([n]) => n === pref)
  return pref !== 'auto' && first ? [first, ...all.filter((x) => x !== first)] : all
}

// ── season helper ────────────────────────────────────────────────────────────
function currentSeason(d = new Date()) {
  const m = d.getMonth()
  const name = ['WINTER', 'WINTER', 'SPRING', 'SPRING', 'SPRING', 'SUMMER', 'SUMMER', 'SUMMER', 'FALL', 'FALL', 'FALL', 'WINTER'][m]
  return { name, year: m === 11 ? d.getFullYear() + 1 : d.getFullYear() }
}

// ═════════════════════════════════════════════════════════════════════════════
// AniList (GraphQL) — primary
// ═════════════════════════════════════════════════════════════════════════════
const M = `fragment M on Media { id idMal title { romaji english native } coverImage { large extraLarge color } bannerImage averageScore format status seasonYear startDate { year } episodes duration genres }`

async function gql(query, variables, signal, ms) {
  const j = await http(ANILIST, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables }),
  }, signal, ms)
  if (!j.data) throw new Error((j.errors && j.errors[0] && j.errors[0].message) || 'AniList error')
  return j.data
}

function fromAniList(m) {
  const t = m.title || {}
  return {
    id: m.id,
    malId: m.idMal || null,
    title: t.english || t.romaji || t.native || 'Untitled',
    romaji: t.romaji || null,
    native: t.native || null,
    cover: m.coverImage ? m.coverImage.large || m.coverImage.extraLarge : null,
    banner: m.bannerImage || null,
    color: m.coverImage ? m.coverImage.color : null,
    score: m.averageScore || null,
    format: m.format || null,
    year: m.seasonYear || (m.startDate && m.startDate.year) || null,
    status: m.status || null,
    episodes: m.episodes || null,
    duration: m.duration || null,
    genres: m.genres || [],
    description: clean(m.description),
    nextAiring: m.nextAiringEpisode ? { episode: m.nextAiringEpisode.episode, airingAt: m.nextAiringEpisode.airingAt } : null,
  }
}

const alRails = async (signal) => {
  const s = currentSeason()
  const d = await gql(
    `query($season: MediaSeason, $year: Int) {
      trending: Page(perPage: 20) { media(type: ANIME, sort: TRENDING_DESC, isAdult: false) { ...M description(asHtml: false) nextAiringEpisode { episode airingAt } } }
      season:   Page(perPage: 20) { media(type: ANIME, season: $season, seasonYear: $year, sort: POPULARITY_DESC, isAdult: false) { ...M nextAiringEpisode { episode airingAt } } }
      popular:  Page(perPage: 20) { media(type: ANIME, sort: POPULARITY_DESC, isAdult: false) { ...M } }
      top:      Page(perPage: 20) { media(type: ANIME, sort: SCORE_DESC, isAdult: false) { ...M } }
      movies:   Page(perPage: 20) { media(type: ANIME, format: MOVIE, sort: POPULARITY_DESC, isAdult: false) { ...M } }
    } ${M}`,
    { season: s.name, year: s.year }, signal)
  const out = {}
  for (const k of ['trending', 'season', 'popular', 'top', 'movies']) out[k] = (d[k].media || []).map(fromAniList)
  return out
}

// ── search helpers: the word list behind spelling fixes and tag / genre matching (see lib/search.js) ──
// One AniList request (300 popular titles + every tag and genre name), kept 3 days in this browser.
const LEX_KEY = 'thy_lex_v1'
const LEX_TTL = 3 * 24 * 60 * MIN
let lexP = null
function loadLexicon() {
  if (lexP) return lexP
  lexP = (async () => {
    try {
      const o = JSON.parse(localStorage.getItem(LEX_KEY) || 'null')
      if (o && o.exp > Date.now() && o.v) return buildLexicon(o.v)
    } catch (e) {}
    const pages = [1, 2, 3, 4, 5, 6]
    const d = await gql(`{
      ${pages.map((i) => `p${i}: Page(page: ${i}, perPage: 50) { media(type: ANIME, sort: POPULARITY_DESC, isAdult: false) { title { english romaji } synonyms } }`).join('\n')}
      MediaTagCollection { name isAdult }
      GenreCollection
    }`, {}, undefined, 12000)
    const v = {
      // each title kept as its distinct words only — a few KB instead of the full names
      titles: pages.flatMap((i) => (d['p' + i] && d['p' + i].media) || []).map((m) => {
        const ws = new Set()
        for (const s of [m.title && m.title.english, m.title && m.title.romaji, ...(m.synonyms || [])]) words(norm(s)).forEach((w) => ws.add(w))
        return [[...ws].join(' ')]
      }),
      tags: (d.MediaTagCollection || []).filter((t) => !t.isAdult).map((t) => t.name),
      genres: (d.GenreCollection || []).filter((g) => g !== 'Hentai'),
    }
    try { localStorage.setItem(LEX_KEY, JSON.stringify({ exp: Date.now() + LEX_TTL, v })) } catch (e) {}
    return buildLexicon(v)
  })().catch(() => { lexP = null; return buildLexicon({ genres: GENRES }) })   // AniList down: try again next search
  return lexP
}
/** the word list if it's ready within `ms` (the first search of a visit shouldn't wait long for it), else null */
const lexiconSoon = (ms) => Promise.race([loadLexicon(), sleep(ms).then(() => null)])

const S = `fragment S on Media { ...M synonyms popularity trending favourites startDate { year month day } }`
const PAGE = (alias, args, per = 24, extra = '') =>
  `${alias}: Page(page: $page, perPage: ${per}) { pageInfo { hasNextPage } media(type: ANIME, ${args}, isAdult: false) { ...S ${extra} } }`

/**
 * Search with a query, AniList: up to three lookups in one request — the query as typed, its spelling-fixed form
 * ("villaness" → "villainess") and, when it names a tag or genre, popular anime with that tag / genre — merged and
 * ranked (exact title first, see rankMedia). A first page with hardly any title matches also tries the words one by
 * one (and the start of long ones), keeping only close look-alikes.
 */
const alSmartSearch = async ({ q, genre, format, sort, page, quick }, signal) => {
  const qn = norm(q)
  const lex = await lexiconSoon(2500)
  const cq = correctQuery(qn, lex)
  const rel = relatedFilters(cq || qn, lex)
  const pg = page || 1

  const vars = { page: pg, q: q.trim(), genre: genre || undefined, format: format || undefined, sort: [sort || 'SEARCH_MATCH'] }
  const decl = ['$page: Int', '$q: String', '$genre: String', '$format: MediaFormat', '$sort: [MediaSort]']
  const parts = [PAGE('s', 'search: $q, genre: $genre, format: $format, sort: $sort')]
  if (cq) {
    vars.cq = cq; decl.push('$cq: String')
    parts.push(PAGE('c', 'search: $cq, genre: $genre, format: $format, sort: $sort'))
  }
  if (rel) {
    // the user's own genre filter stays an "and"; the related genres / tags narrow it down further
    const rg = rel.genres.slice(), rt = rel.tags.slice()
    vars.rg1 = genre || rg.shift(); vars.rgs = rg.length ? rg : undefined
    vars.rt1 = rt.shift(); vars.rts = rt.length ? rt : undefined
    vars.rsort = [sort || 'POPULARITY_DESC']
    decl.push('$rg1: String', '$rgs: [String]', '$rt1: String', '$rts: [String]', '$rsort: [MediaSort]')
    parts.push(PAGE('r', 'genre: $rg1, genre_in: $rgs, tag: $rt1, tag_in: $rts, format: $format, sort: $rsort', 24, rel.tags.length > 1 ? 'tags { name }' : ''))
  }
  const d = await gql(`query(${decl.join(', ')}) { ${parts.join('\n')} } ${S} ${M}`, vars, signal)

  // AniList reads a second genre / tag as "either"; related anime have to carry all of them ("romcom" = both)
  const needG = rel ? [...rel.genres, ...(genre ? [genre] : [])] : []
  const needT = rel && rel.tags.length > 1 ? rel.tags : []
  const fits = (m) => needG.every((g) => (m.genres || []).includes(g)) && needT.every((t) => (m.tags || []).some((x) => x.name === t))
  const entries = []
  for (const k of ['s', 'c', 'r']) ((d[k] && d[k].media) || []).forEach((m, i) => { if (k !== 'r' || fits(m)) entries.push({ media: m, from: k, pos: i }) })
  const hasNext = ['s', 'c', 'r'].some((k) => d[k] && d[k].pageInfo && d[k].pageInfo.hasNextPage)

  // Last resort for a first page with almost no title matches: the words one at a time (and the start of long
  // ones, for typos the word list doesn't know) — rankMedia then keeps only results that really look alike.
  if (pg === 1 && !quick) {                                   // (not for the as-you-type suggestions)
    const qq = cq || qn, qw = words(qn), cw = cq ? words(cq) : null
    const good = new Set(entries.filter((e) => namesOf(e.media).some((n) =>
      titleScore(qn, qw, n) >= 640 || (cw && titleScore(cq, cw, n) >= 640))).map((e) => e.media.id))
    if (good.size < 5) {
      const ws = words(qq).filter((w) => w.length >= 3).sort((a, b) => b.length - a.length)
      const tries = []
      if (ws.length > 1) ws.slice(0, 3).forEach((w) => tries.push(w))
      ws.filter((w) => w.length >= 5).slice(0, 2).forEach((w) => tries.push(w.slice(0, Math.max(4, Math.ceil(w.length * 0.6)))))
      const uniq = [...new Set(tries)].filter((t) => t !== qq).slice(0, 4)
      if (uniq.length) {
        try {
          const wv = { page: 1, genre: genre || undefined, format: format || undefined }
          uniq.forEach((t, i) => { wv['w' + i] = t })
          const w = await gql(
            `query($page: Int, $genre: String, $format: MediaFormat, ${uniq.map((_, i) => '$w' + i + ': String').join(', ')}) {
              ${uniq.map((_, i) => PAGE('w' + i, `search: $w${i}, genre: $genre, format: $format, sort: [SEARCH_MATCH]`, 15)).join('\n')}
            } ${S} ${M}`, wv, signal)
          uniq.forEach((_, i) => ((w['w' + i] && w['w' + i].media) || []).forEach((m, k) => entries.push({ media: m, from: 'w', pos: k })))
        } catch (e) { if (aborted(signal)) throw abortErr() }
      }
    }
  }

  let list = rankMedia(entries, qn, cq)
  if (sort) list = sortMedia(list, sort)
  return {
    results: list.map(fromAniList),
    hasNext,
    corrected: cq || null,
    related: rel ? [...rel.tags, ...rel.genres] : [],
  }
}

/** Kitsu / YumeList / Jikan: a misspelled query that finds little is tried again spelled right; title matches first. */
async function backupSearch(fn, p, signal) {
  const d = await fn(p, signal)
  if (!p.q || !p.q.trim()) return d
  const qn = norm(p.q)
  let results = d.results || []
  let corrected = null
  if (results.length < 5 && (p.page || 1) === 1) {
    const cq = correctQuery(qn, await lexiconSoon(1500))
    if (cq) {
      try {
        const d2 = await fn({ ...p, q: cq }, signal)
        const seen = new Set(results.map((a) => a.id || 'm' + a.malId))
        results = results.concat((d2.results || []).filter((a) => !seen.has(a.id || 'm' + a.malId)))
        corrected = cq
      } catch (e) { if (aborted(signal)) throw abortErr() }
    }
  }
  return { ...d, results: p.sort ? results : rankCards(results, corrected || qn), corrected }
}

const alSearch = async ({ q, genre, format, sort, page, quick }, signal) => {
  if (q && q.trim()) return alSmartSearch({ q, genre, format, sort, page, quick }, signal)
  const d = await gql(
    `query($q: String, $page: Int, $genre: String, $format: MediaFormat, $sort: [MediaSort]) {
      Page(page: $page, perPage: 24) {
        pageInfo { hasNextPage }
        media(type: ANIME, search: $q, genre: $genre, format: $format, sort: $sort, isAdult: false) { ...M }
      }
    } ${M}`,
    { q: q || undefined, page: page || 1, genre: genre || undefined, format: format || undefined, sort: [sort || (q ? 'SEARCH_MATCH' : 'POPULARITY_DESC')] },
    signal)
  return { results: d.Page.media.map(fromAniList), hasNext: !!d.Page.pageInfo.hasNextPage }
}

const alAnime = async ({ id, mal }, signal) => {
  const d = await gql(
    `query($id: Int, $mal: Int) {
      Media(id: $id, idMal: $mal, type: ANIME) {
        ...M description(asHtml: false)
        studios(isMain: true) { nodes { name } }
        trailer { id site }
        nextAiringEpisode { episode airingAt }
        airingSchedule(notYetAired: true, perPage: 50) { nodes { episode airingAt } }
        streamingEpisodes { title thumbnail }
        relations { edges { relationType node { ...M type } } }
        recommendations(sort: RATING_DESC, perPage: 12) { nodes { mediaRecommendation { ...M } } }
      }
    } ${M}`,
    { id: id ? +id : undefined, mal: mal ? +mal : undefined }, signal)
  const m = d.Media
  if (!m) throw new Error('Not found on AniList')
  return {
    ...fromAniList(m),
    cover: (m.coverImage && (m.coverImage.extraLarge || m.coverImage.large)) || null,
    studios: ((m.studios && m.studios.nodes) || []).map((s) => s.name),
    trailer: m.trailer ? { site: m.trailer.site, id: m.trailer.id } : null,
    schedule: ((m.airingSchedule && m.airingSchedule.nodes) || [])
      .filter((n) => n && n.episode > 0 && n.airingAt > 0)
      .map((n) => ({ episode: n.episode, airingAt: n.airingAt }))
      .sort((x, y) => x.episode - y.episode),
    streamingEpisodes: m.streamingEpisodes || [],
    relations: ((m.relations && m.relations.edges) || [])
      .filter((e) => e.node && e.node.type === 'ANIME')
      .map((e) => ({ type: e.relationType, card: fromAniList(e.node) })),
    recommendations: ((m.recommendations && m.recommendations.nodes) || [])
      .map((n) => n.mediaRecommendation).filter(Boolean).map(fromAniList),
  }
}

/**
 * Every season of a title: its whole prequel / sequel chain on AniList (Season 1, 2, the movie in between, …),
 * oldest first. Follows only PREQUEL / SEQUEL links, so side stories, spin-offs and music videos stay out.
 * One request per step along the chain (both directions at once), at most 8 steps / 40 entries.
 */
const SEASON_LINKS = ['PREQUEL', 'SEQUEL']
const alSeasons = async (id, signal) => {
  const F = 'id idMal title { romaji english native } coverImage { large color } bannerImage averageScore format status seasonYear startDate { year month day } episodes duration'
  const found = new Map()
  let ask = [+id]
  for (let step = 0; ask.length && step < 8 && found.size < 40; step++) {
    const d = await gql(
      `query($ids: [Int]) { Page(perPage: 50) { media(id_in: $ids, type: ANIME) { ${F} relations { edges { relationType node { id type format } } } } } }`,
      { ids: ask }, signal, 8000)
    const next = new Set()
    for (const m of (d.Page && d.Page.media) || []) {
      found.set(m.id, m)
      for (const e of (m.relations && m.relations.edges) || []) {
        const n = e.node
        if (SEASON_LINKS.includes(e.relationType) && n && n.type === 'ANIME' && n.format !== 'MUSIC') next.add(n.id)
      }
    }
    ask = [...next].filter((x) => !found.has(x))
  }
  if (!found.has(+id)) return []
  const when = (m) => { const s = m.startDate || {}; return s.year ? s.year * 10000 + (s.month || 12) * 100 + (s.day || 31) : Infinity }
  return [...found.values()].filter((m) => m.format !== 'MUSIC').sort((x, y) => when(x) - when(y) || x.id - y.id).map(fromAniList)
}

/** Just the airing schedule, for details that came from another source (they don't have one). */
const alSchedule = async ({ id, malId }, signal) => {
  const d = await gql(
    `query($id: Int, $mal: Int) {
      Media(id: $id, idMal: $mal, type: ANIME) {
        status episodes
        nextAiringEpisode { episode airingAt }
        airingSchedule(notYetAired: true, perPage: 50) { nodes { episode airingAt } }
      }
    }`,
    { id: id ? +id : undefined, mal: !id && malId ? +malId : undefined }, signal, 5000)
  const m = d.Media
  if (!m) throw new Error('Not found on AniList')
  return {
    status: m.status || null,
    episodes: m.episodes || null,
    nextAiring: m.nextAiringEpisode ? { episode: m.nextAiringEpisode.episode, airingAt: m.nextAiringEpisode.airingAt } : null,
    schedule: ((m.airingSchedule && m.airingSchedule.nodes) || [])
      .filter((n) => n && n.episode > 0 && n.airingAt > 0)
      .map((n) => ({ episode: n.episode, airingAt: n.airingAt }))
      .sort((x, y) => x.episode - y.episode),
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// Kitsu (JSON:API) — first backup, also the main source of episode titles + thumbnails
// ═════════════════════════════════════════════════════════════════════════════
const K_STATUS = { current: 'RELEASING', finished: 'FINISHED', tba: 'NOT_YET_RELEASED', unreleased: 'NOT_YET_RELEASED', upcoming: 'NOT_YET_RELEASED' }
const K_FORMAT = { TV: 'TV', movie: 'MOVIE', OVA: 'OVA', ONA: 'ONA', special: 'SPECIAL', music: 'MUSIC' }
const K_SORT = { POPULARITY_DESC: 'popularityRank', TRENDING_DESC: 'popularityRank', SCORE_DESC: 'ratingRank', START_DATE_DESC: '-startDate', FAVOURITES_DESC: '-favoritesCount' }
const K_FORMAT_REV = { TV: 'TV', MOVIE: 'movie', OVA: 'OVA', ONA: 'ONA', SPECIAL: 'special' }

const indexIncluded = (j) => new Map((j.included || []).map((x) => [x.type + ':' + x.id, x]))

function fromKitsu(item, inc) {
  const a = item.attributes || {}
  const rel = item.relationships || {}
  const maps = ((rel.mappings && rel.mappings.data) || []).map((r) => inc.get('mappings:' + r.id)).filter(Boolean)
  const ext = (site) => {
    const m = maps.find((x) => x.attributes && x.attributes.externalSite === site)
    return (m && parseInt(m.attributes.externalId, 10)) || null
  }
  const genres = ((rel.genres && rel.genres.data) || []).map((r) => inc.get('genres:' + r.id)).filter(Boolean).map((g) => g.attributes.name)
  const t = a.titles || {}
  const rating = parseFloat(a.averageRating)
  return {
    id: ext('anilist/anime'),
    malId: ext('myanimelist/anime'),
    kitsuId: item.id,
    title: t.en || t.en_us || a.canonicalTitle || 'Untitled',
    romaji: t.en_jp || a.canonicalTitle || null,
    native: t.ja_jp || null,
    cover: a.posterImage ? a.posterImage.large || a.posterImage.original : null,
    banner: a.coverImage ? a.coverImage.large || a.coverImage.original : null,
    color: null,
    score: isNaN(rating) ? null : Math.round(rating),
    format: K_FORMAT[a.subtype] || null,
    year: a.startDate ? parseInt(a.startDate.slice(0, 4), 10) : null,
    status: K_STATUS[a.status] || null,
    episodes: a.episodeCount || null,
    duration: a.episodeLength || null,
    genres,
    studios: [],
    description: clean(a.synopsis),
    trailer: a.youtubeVideoId ? { site: 'youtube', id: a.youtubeVideoId } : null,
  }
}

async function kitsuList(params, signal) {
  const j = await http(`${KITSU}/anime?${qs({ include: 'mappings', 'page[limit]': 20, ...params })}`, KITSU_OPTS, signal)
  const inc = indexIncluded(j)
  return {
    results: (j.data || []).map((x) => fromKitsu(x, inc)).filter((c) => c.id || c.malId), // no id = can't stream = useless
    hasNext: !!(j.links && j.links.next),
  }
}

const kRails = async (signal) => {
  const s = currentSeason()
  const [trending, season, popular, top, movies] = await Promise.all([
    kitsuList({ 'filter[status]': 'current', sort: 'popularityRank' }, signal),
    kitsuList({ 'filter[season]': s.name.toLowerCase(), 'filter[seasonYear]': s.year, sort: 'popularityRank' }, signal),
    kitsuList({ sort: 'popularityRank' }, signal),
    kitsuList({ sort: 'ratingRank' }, signal),
    kitsuList({ 'filter[subtype]': 'movie', sort: 'popularityRank' }, signal),
  ])
  return { trending: trending.results, season: season.results, popular: popular.results, top: top.results, movies: movies.results }
}

const kSearch = ({ q, genre, format, sort, page }, signal) =>
  kitsuList({
    'filter[text]': q,
    'filter[genres]': genre ? genre.toLowerCase().replace(/\s+/g, '-') : '',
    'filter[subtype]': K_FORMAT_REV[format] || '',
    sort: K_SORT[sort] || '',
    'page[offset]': ((page || 1) - 1) * 20,
  }, signal)

/** AniList/MAL id → Kitsu anime id, using Kitsu's mapping table. */
async function kitsuId({ id, malId }, signal) {
  return cached('kid:' + (id || '') + ':' + (malId || ''), 24 * 60 * MIN, async () => {
    for (const [site, ext] of [['anilist/anime', id], ['myanimelist/anime', malId]]) {
      if (!ext) continue
      try {
        const j = await http(`${KITSU}/mappings?${qs({ 'filter[externalSite]': site, 'filter[externalId]': ext, include: 'item' })}`, KITSU_OPTS, signal)
        const item = (j.included || []).find((x) => x.type === 'anime')
        if (item) return item.id
      } catch (e) { if (aborted(signal)) throw abortErr() }
    }
    return null
  })
}

const kAnime = async ({ id, mal }, signal) => {
  const kid = await kitsuId({ id, malId: mal }, signal)
  if (!kid) throw new Error('Not found on Kitsu')
  const j = await http(`${KITSU}/anime/${kid}?include=mappings,genres`, KITSU_OPTS, signal)
  return fromKitsu(j.data, indexIncluded(j))
}

/** Per-episode info from Kitsu (first 100 episodes — 5 parallel pages of 20, the API's max page size). */
async function kitsuEpisodes(a, signal) {
  const kid = a.kitsuId || (await kitsuId(a, signal))
  if (!kid) throw new Error('No Kitsu mapping')
  const page = (n) => http(`${KITSU}/anime/${kid}/episodes?${qs({ 'page[limit]': 20, 'page[offset]': n * 20, sort: 'number' })}`, KITSU_OPTS, signal)
  const first = await page(0)
  const total = (first.meta && first.meta.count) || (first.data || []).length
  const more = await Promise.all(
    Array.from({ length: Math.max(0, Math.min(Math.ceil(total / 20), 5) - 1) }, (_, i) =>
      page(i + 1).catch((e) => { if (aborted(signal)) throw abortErr(); return { data: [] } })))
  const items = [first, ...more].flatMap((p) => p.data || []).map((e) => ({
    number: e.attributes.number,
    title: e.attributes.canonicalTitle || (e.attributes.titles && (e.attributes.titles.en_us || e.attributes.titles.en_jp)) || '',
    thumbnail: e.attributes.thumbnail ? e.attributes.thumbnail.original : null,
    airdate: e.attributes.airdate || '',
    description: clean(e.attributes.synopsis),
  }))
  return { items, total }
}

// ═════════════════════════════════════════════════════════════════════════════
// Jikan (unofficial MyAnimeList API) — last-resort backup. Rate-limited, so requests are queued.
// ═════════════════════════════════════════════════════════════════════════════
const J_FORMAT = { TV: 'TV', Movie: 'MOVIE', OVA: 'OVA', ONA: 'ONA', Special: 'SPECIAL', 'TV Special': 'SPECIAL', Music: 'MUSIC' }
const J_STATUS = { 'Finished Airing': 'FINISHED', 'Currently Airing': 'RELEASING', 'Not yet aired': 'NOT_YET_RELEASED' }
const J_TYPE_REV = { TV: 'tv', MOVIE: 'movie', OVA: 'ova', ONA: 'ona', SPECIAL: 'special' }
const J_SORT = {
  POPULARITY_DESC: { order_by: 'popularity', sort: 'asc' }, // MAL popularity is a rank: 1 = most popular
  TRENDING_DESC: { order_by: 'popularity', sort: 'asc', status: 'airing' },
  SCORE_DESC: { order_by: 'score', sort: 'desc' },
  START_DATE_DESC: { order_by: 'start_date', sort: 'desc' },
  FAVOURITES_DESC: { order_by: 'favorites', sort: 'desc' },
}

let jikanQueue = Promise.resolve()
function jikan(path, signal) {
  const run = jikanQueue.then(() => { if (aborted(signal)) throw abortErr(); return http(JIKAN + path, {}, signal, 12000) })
  jikanQueue = run.catch(() => {}).then(() => sleep(380)) // ≤ 3 req/s
  return run
}

function fromJikan(m) {
  const img = m.images && ((m.images.webp && m.images.webp.large_image_url) || (m.images.jpg && m.images.jpg.large_image_url))
  const from = m.aired && m.aired.prop && m.aired.prop.from
  return {
    id: null,
    malId: m.mal_id,
    title: m.title_english || m.title || 'Untitled',
    romaji: m.title || null,
    native: m.title_japanese || null,
    cover: img || null,
    banner: null,
    color: null,
    score: m.score ? Math.round(m.score * 10) : null,
    format: J_FORMAT[m.type] || null,
    year: m.year || (from && from.year) || null,
    status: J_STATUS[m.status] || null,
    episodes: m.episodes || null,
    duration: parseInt(m.duration, 10) || null,
    genres: (m.genres || []).map((g) => g.name),
    studios: (m.studios || []).map((s) => s.name),
    description: clean(m.synopsis),
    trailer: m.trailer && m.trailer.youtube_id ? { site: 'youtube', id: m.trailer.youtube_id } : null,
  }
}

const dedupe = (list) => { const seen = new Set(); return list.filter((c) => (seen.has(c.malId) ? false : seen.add(c.malId))) }
const jList = async (path, signal) => {
  const j = await jikan(path, signal)
  return { results: dedupe((j.data || []).map(fromJikan)), hasNext: !!(j.pagination && j.pagination.has_next_page) }
}

const jRails = async (signal) => {
  // sequential on purpose: the queue enforces Jikan's rate limit
  const trending = await jList('/top/anime?filter=airing&limit=20&sfw=true', signal)
  const season = await jList('/seasons/now?limit=20&sfw=true', signal)
  const popular = await jList('/top/anime?filter=bypopularity&limit=20&sfw=true', signal)
  const top = await jList('/top/anime?limit=20&sfw=true', signal)
  const movies = await jList('/top/anime?type=movie&limit=20&sfw=true', signal)
  return { trending: trending.results, season: season.results, popular: popular.results, top: top.results, movies: movies.results }
}

// NOTE: genre filtering is intentionally skipped on Jikan (it needs MAL genre ids); the UI already warns about this.
const jSearch = ({ q, format, sort, page }, signal) =>
  jList('/anime?' + qs({ q, page: page || 1, limit: 24, sfw: true, type: J_TYPE_REV[format] || '', ...(J_SORT[sort] || {}) }), signal)

const jAnime = async ({ mal }, signal) => {
  if (!mal) throw new Error('Jikan needs a MyAnimeList id')
  const [full, recs] = await Promise.all([
    jikan(`/anime/${mal}/full`, signal),
    jikan(`/anime/${mal}/recommendations`, signal).catch((e) => { if (aborted(signal)) throw abortErr(); return { data: [] } }),
  ])
  return {
    ...fromJikan(full.data),
    recommendations: dedupe((recs.data || []).slice(0, 12).map((r) => fromJikan(r.entry || {})).filter((c) => c.malId)),
  }
}

async function jikanEpisodes(mal, signal) {
  const items = []
  for (let p = 1; p <= 3; p++) { // up to 300 episodes
    const j = await jikan(`/anime/${mal}/episodes?page=${p}`, signal)
    for (const e of j.data || []) {
      items.push({ number: e.mal_id, title: e.title || '', airdate: e.aired ? String(e.aired).slice(0, 10) : '', filler: !!e.filler })
    }
    if (!(j.pagination && j.pagination.has_next_page)) break
  }
  return { items, total: items.length }
}

// ═════════════════════════════════════════════════════════════════════════════
// More episode names — ani.zip and TVmaze. Free, no key, and both answer browser requests.
// ═════════════════════════════════════════════════════════════════════════════
const ANIZIP = 'https://api.ani.zip/mappings'
const TVMAZE = 'https://api.tvmaze.com'

/** "Episode 5", "第5話", "TBA"… are placeholders, not names */
const realTitle = (t) => {
  t = typeof t === 'string' ? t.trim() : ''
  return t && !/^(?:(?:episode|ep\.?)\s*\d+|第?\s*\d+\s*話|tba|tbd|n\/a|untitled)$/i.test(t) ? t : ''
}

/**
 * ani.zip: TheTVDB + AniDB episode data for exactly this AniList (or MAL) entry, numbered the way the site numbers it
 * (a split season's second half starts at 1). Names, air dates, stills and synopses in one quick request.
 */
async function aniZipEpisodes(a, signal) {
  const by = a.id ? 'anilist_id=' + a.id : a.malId ? 'mal_id=' + a.malId : ''
  if (!by) throw new Error('No id for ani.zip')
  const j = await http(ANIZIP + '?' + by, {}, signal, 8000)
  const items = []
  for (const [k, e] of Object.entries(j.episodes || {})) {
    if (!/^\d+$/.test(k) || !e) continue // specials ("S1", "C2"…) aren't in the episode list
    const t = e.title || {}
    const tick = (s) => (s ? String(s).replace(/`/g, '\u2019') : s) // its data writes apostrophes as backticks
    items.push({
      number: +k,
      title: tick(realTitle(t.en) || realTitle(t['x-jat'])), // English, else the romanised Japanese name
      thumbnail: e.image || null,
      airdate: e.airdate || '',
      description: tick(clean(e.overview)),
      season: e.seasonNumber, episode: e.episodeNumber, // where it sits on TheTVDB (for TVmaze below)
    })
  }
  const m = j.mappings || {}
  return { items, total: j.episodeCount || items.length, tvdb: m.thetvdb_id || null, imdb: m.imdb_id || null }
}

/**
 * TVmaze: English names, often the first to have them for shows airing now. Found through ani.zip's TheTVDB / IMDb id
 * and matched by its season + episode numbers (counting on past the last one ani.zip knows). Without an id, only a
 * show with exactly this anime's name and year counts, read as its first season.
 */
async function tvmazeEpisodes(a, z, upTo, signal) {
  const get = (path) => http(TVMAZE + path, {}, signal, 6000)
  const soft = (p) => p.catch((e) => { if (aborted(signal)) throw abortErr(); return null }) // 404: TVmaze hasn't got it
  let show = null
  if (z && z.tvdb) show = await soft(get('/lookup/shows?thetvdb=' + z.tvdb))
  if (!show && z && z.imdb) show = await soft(get('/lookup/shows?imdb=' + z.imdb))
  if (!show) {
    const name = a.title || a.romaji
    if (!name) return null
    const s = await soft(get('/singlesearch/shows?' + qs({ q: name })))
    const names = [a.title, a.romaji, a.english].filter(Boolean).map(norm)
    if (!s || !names.includes(norm(s.name)) || (a.year && s.premiered && +s.premiered.slice(0, 4) !== a.year)) return null
    show = s
  }
  const eps = await get('/shows/' + show.id + '/episodes')
  const at = new Map((eps || []).map((e) => [e.season + 'x' + e.number, e]))
  const known = ((z && z.items) || []).filter((e) => e.season != null && e.episode != null)
  const where = new Map(known.map((e) => [e.number, [e.season, e.episode]]))
  const last = known.reduce((m, e) => (!m || e.number > m.number ? e : m), null)
  const items = []
  for (let k = 1; k <= Math.max(upTo || 0, last ? last.number : 0); k++) {
    const [s, n] = where.get(k) || (last ? [last.season, last.episode + (k - last.number)] : [1, k])
    const e = at.get(s + 'x' + n)
    if (e) items.push({ number: k, title: e.name, airdate: e.airdate || '', thumbnail: e.image ? e.image.original || e.image.medium : null, description: clean(e.summary) })
  }
  return items
}

/**
 * Ask several sources at once. Stop waiting as soon as the answers in hand name every episode in `need`, or after ms
 * (a source that's down mustn't hold the list up). Answers come back in the order asked — that's their priority —
 * with null for any that failed or hadn't answered yet.
 */
function gather(fns, ms, need) {
  const got = fns.map(() => null)
  return new Promise((resolve) => {
    let left = fns.length
    let over = false
    const done = () => { if (!over) { over = true; clearTimeout(timer); resolve(got.slice()) } }
    const timer = setTimeout(done, ms)
    const allNamed = () => {
      const named = new Set()
      for (const items of got) for (const e of items || []) if (realTitle(e.title)) named.add(e.number)
      return need.every((n) => named.has(n))
    }
    fns.forEach((fn, i) => Promise.resolve().then(fn).then((v) => { got[i] = v }, () => {})
      .then(() => { if (--left === 0 || allNamed()) done() }))
  })
}

// ═════════════════════════════════════════════════════════════════════════════
// Public API (same names/shapes the pages already use)
// ═════════════════════════════════════════════════════════════════════════════
export const api = {
  async home(signal) {
    return cached('home:' + getSource(), 10 * MIN, async () => {
      const [provider, rails] = await chain(
        sources(() => alRails(signal), () => kRails(signal), () => yume.home(signal), () => jRails(signal)), signal)
      if (!Object.values(rails).some((l) => l && l.length)) throw new Error('No anime returned')
      return { rails, provider }
    })
  },

  async search(p, signal) {
    const key = 'search:' + getSource() + JSON.stringify([p.q || '', p.genre || '', p.format || '', p.sort || '', p.page || 1, p.quick ? 1 : 0])
    return cached(key, 10 * MIN, async () => {
      const [provider, d] = await chain(
        sources(
          () => alSearch(p, signal),
          () => backupSearch(kSearch, p, signal),
          () => backupSearch((pp, s) => yume.search(pp, s), p, signal),
          () => backupSearch(jSearch, p, signal)), signal)
      return { ...d, provider }
    })
  },

  /** Start loading the search word list early (search box focused, search page opened) so the first search is quick. */
  warmSearch() { loadLexicon().catch(() => {}) },

  async anime({ id, mal }, signal) {
    return cached('anime:' + getSource() + ':' + (id || '') + ':' + (mal || ''), 30 * MIN, async () => {
      const [provider, a] = await chain(
        sources(() => alAnime({ id, mal }, signal), () => kAnime({ id, mal }, signal), () => yume.anime({ id, mal }, signal), () => jAnime({ mal }, signal)), signal)
      return { ...a, provider }
    })
  },

  /**
   * The seasons of a title, oldest first (see alSeasons): [] when it has only one, or AniList can't be reached.
   * The chain is the same from every season in it, so it is remembered for all of them at once.
   */
  async seasons({ id }, signal) {
    if (!id) return []
    return cached('seasons:' + id, 6 * 60 * MIN, async () => {
      const list = await alSeasons(id, signal)
      for (const s of list) if (s.id !== +id) remember('seasons:' + s.id, 6 * 60 * MIN, list)
      return list
    })
  },

  /**
   * Episode list for an anime card. Counts come from AniList; names/thumbnails/air dates are layered on from the
   * preferred provider (Kitsu by default), then — only while some episode that's out still has no name —
   * ani.zip, then the other providers + TVmaze together, then AniList's own streamingEpisodes. Earlier sources win
   * each field; later ones only fill gaps. Never fails: worst case is "Episode N".
   * Returns { episodes: [{number,title,thumbnail,airdate,description,filler}], upcoming, total }
   */
  async episodes(a, signal) {
    return cached('ep2:' + getSource() + ':' + (a.id || '') + ':' + (a.malId || ''), 15 * MIN, async () => {
      const meta = new Map()
      const put = (n, patch) => {
        if (!n) return
        const cur = meta.get(n) || {}
        for (let [k, v] of Object.entries(patch)) {
          if (k === 'number') continue
          if (k === 'title') v = realTitle(v) // "Episode 5" from a provider is no name: leave the gap for the next one
          if (v && !cur[k]) cur[k] = v
        }
        meta.set(n, cur)
      }
      let kTotal = 0
      let jTotal = 0
      let yTotal = 0
      let zTotal = 0
      const today = localDay()

      // Which episodes should have a name by now: every one that's out (before we know, every one we've heard of)
      const outNow = () => {
        if (a.status === 'NOT_YET_RELEASED') return 0
        if (a.status === 'RELEASING') {
          if (a.nextAiring && a.nextAiring.episode) return a.nextAiring.episode - 1
          const aired = [...meta.entries()].filter(([, m]) => !m.airdate || m.airdate <= today).map(([k]) => k)
          return aired.length ? Math.max(...aired) : 0
        }
        return a.episodes || Math.max(0, ...meta.keys())
      }
      const gaps = () => {
        const n = Math.min(outNow(), 5000)
        if (!n) return meta.size === 0
        for (let i = 1; i <= n; i++) if (!(meta.get(i) || {}).title) return true
        return false
      }

      const viaKitsu = async () => { const k = await kitsuEpisodes(a, signal); kTotal = k.total; return k.items }
      const viaJikan = async () => {
        if (!a.malId) return null
        const j = await jikanEpisodes(a.malId, signal); jTotal = j.total; return j.items
      }
      const viaYume = async () => {
        if (!yume.enabled || !(a.id || a.malId || a.yumeId)) return null
        const y = await yume.episodes(a, signal); yTotal = y.total; return y.items
      }
      const take = (items) => { for (const e of items || []) put(e.number, e) }
      const ask = async (fn) => { try { take(await fn()) } catch (e) { if (aborted(signal)) throw abortErr() } }

      // 1. the provider picked in Settings (Kitsu on Automatic)
      const pref = getSource()
      const [first, ...others] =
        pref === 'yumelist' ? [viaYume, viaKitsu, viaJikan]
          : pref === 'jikan' ? [viaJikan, viaKitsu, viaYume]
            : [viaKitsu, viaJikan, viaYume]
      await ask(first)

      // 2. names still missing (Kitsu has none for most shows airing now, and reads only 100 episodes): ani.zip
      let z = null
      if (gaps()) await ask(async () => { z = await aniZipEpisodes(a, signal); zTotal = z.total; return z.items })

      // 3. still missing: the other providers and TVmaze, all at once (up to 6 s); names taken in this order
      if (gaps() && outNow()) {
        const need = []
        for (let i = 1, n = Math.min(outNow(), 5000); i <= n; i++) if (!(meta.get(i) || {}).title) need.push(i)
        const got = await gather([...others, () => tvmazeEpisodes(a, z, outNow(), signal)], 6000, need)
        if (aborted(signal)) throw abortErr()
        got.forEach(take)
      }

      for (const se of a.streamingEpisodes || []) { // AniList's licensed-stream episode titles (lowest priority)
        const m = /(?:episode|ep\.?)\s*(\d+)/i.exec(se.title || '')
        if (m) put(parseInt(m[1], 10), { title: se.title.replace(/^.*?\d+\s*[-–:]\s*/, ''), thumbnail: se.thumbnail })
      }

      // Details from Kitsu / Jikan / YumeList (picked in Settings) have no airing schedule: ask AniList for just that.
      // (Not when AniList just failed — on "Automatic" that's the only way the details come from elsewhere.)
      if (!a.schedule && a.provider && a.provider !== 'anilist' && getSource() !== 'auto' && (a.id || a.malId) &&
          (a.status === 'RELEASING' || a.status === 'NOT_YET_RELEASED')) {
        try {
          const s = await alSchedule(a, signal)
          a = { ...a, status: s.status || a.status, episodes: a.episodes || s.episodes, nextAiring: s.nextAiring, schedule: s.schedule }
        } catch (e) { if (aborted(signal)) throw abortErr() }
      }

      // AniList's airing times for the episodes still to come (older cached details only have the next one)
      const sched = new Map((a.schedule || []).map((s) => [s.episode, s.airingAt]))
      if (a.nextAiring && a.nextAiring.episode && a.nextAiring.airingAt && !sched.has(a.nextAiring.episode)) sched.set(a.nextAiring.episode, a.nextAiring.airingAt)
      const counted = a.episodes || kTotal || jTotal || yTotal || zTotal || Math.max(0, ...meta.keys())

      // How many episodes exist *right now*?
      let n
      if (a.status === 'NOT_YET_RELEASED') n = 0
      else if (a.status === 'RELEASING' && a.nextAiring && a.nextAiring.episode) n = a.nextAiring.episode - 1
      else if (a.status === 'RELEASING' && !sched.size) {
        // no airing schedule (details came from Kitsu / Jikan): go by the air dates they gave, when there are any
        const aired = [...meta.entries()].filter(([, m]) => m.airdate && m.airdate <= today).map(([k]) => k)
        n = aired.length ? Math.max(...aired) : counted
      } else n = counted

      // ...and which are still to come ("not aired yet", with the air time when it's known)
      let end = 0
      if (a.status === 'RELEASING' || a.status === 'NOT_YET_RELEASED') {
        end = Math.max(a.episodes || 0, ...sched.keys(), ...[...meta.entries()].filter(([, m]) => m.airdate && m.airdate > today).map(([k]) => k))
        end = Math.min(end, n + 300)
      }

      const episodes = Array.from({ length: n }, (_, i) => {
        const num = i + 1
        const m = meta.get(num) || {}
        return { number: num, title: m.title || 'Episode ' + num, thumbnail: m.thumbnail || null, airdate: m.airdate || '', description: m.description || '', filler: !!m.filler }
      })
      const upcoming = Array.from({ length: Math.max(0, end - n) }, (_, i) => {
        const num = n + i + 1
        const m = meta.get(num) || {}
        return { number: num, title: m.title || '', airingAt: sched.get(num) || null, airdate: m.airdate && m.airdate > today ? m.airdate : '' }
      })
      return { episodes, upcoming, total: episodes.length }
    })
  },
}

// ── links ────────────────────────────────────────────────────────────────────
export const animeHref = (a) => (a.id ? '/anime/?id=' + a.id : '/anime/?mal=' + a.malId)
export const watchHref = (id, ep, lang, mal) => '/watch/?' + qs({ id, mal, ep, lang: lang || 'sub' })

// ── "continue watching" ───────────────────────────────────────────────────────
// Always cached in this browser (works signed-out). When signed in, AuthProvider mirrors it to the account
// (Realtime Database users/<uid>/history) through setHistoryHook / replaceHistory below.
const KEY = 'thy_history_v1'
const MAX_HISTORY = 20
const hkey = (x) => x.id || 'm' + x.mal
/** Stable Firebase-safe key for a history entry. */
export const histKey = (x) => (x.id ? 'a' + x.id : 'm' + x.mal)
let historyHook = null
export function setHistoryHook(fn) { historyHook = fn }
const announce = () => { try { window.dispatchEvent(new Event('thy-history')) } catch (e) {} }

export function getHistory() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch (e) { return [] }
}
function writeHistory(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX_HISTORY))) } catch (e) {}
}
/**
 * Remember a watch. `t` / `d` (optional) = where in the episode you are and its length, in seconds (sent by the
 * Yozora player); re-watching the same episode without them keeps the spot already saved.
 * `sync: false` updates this browser only (the account is updated on the next synced call).
 */
export function pushHistory(item, sync = true) {
  try {
    const list = getHistory()
    const prev = list.find((x) => hkey(x) === hkey(item))
    const keep = item.t === undefined && prev && prev.ep === item.ep && prev.t !== undefined ? { t: prev.t, d: prev.d } : null
    const entry = JSON.parse(JSON.stringify({ ...item, ...keep, at: Date.now() })) // drops undefined (Firebase rejects it)
    const rest = list.filter((x) => hkey(x) !== hkey(entry))
    rest.unshift(entry)
    const kept = rest.slice(0, MAX_HISTORY)
    writeHistory(kept)
    announce()
    if (historyHook && sync) historyHook(entry, kept)
  } catch (e) {}
}
/** Seconds to start an episode at, from "continue watching" (0 = from the start / already finished). */
export function resumeAt(id, mal, ep) {
  const h = getHistory().find((x) => (id ? x.id === id : mal && x.mal === mal) && x.ep === ep)
  if (!h || !(h.t > 5)) return 0
  if (h.d && h.t >= h.d - 40) return 0
  return Math.floor(h.t)
}
/** Replace the local list (used when account data arrives or is merged). */
export function replaceHistory(list) {
  // the account may not store positions (older database rules): keep this browser's spot for the same episode
  const local = new Map(getHistory().map((x) => [hkey(x), x]))
  list = list.map((x) => {
    const l = local.get(hkey(x))
    return x.t === undefined && l && l.ep === x.ep && l.t !== undefined ? { ...x, t: l.t, d: l.d } : x
  })
  const sorted = [...list].sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, MAX_HISTORY)
  writeHistory(sorted)
  announce()
  return sorted
}
export function clearLocalHistory() {
  try { localStorage.removeItem(KEY) } catch (e) {}
  announce()
}
export function getLang() {
  try { return localStorage.getItem('thy_lang') === 'dub' ? 'dub' : 'sub' } catch (e) { return 'sub' }
}
export function setLang(l) { try { localStorage.setItem('thy_lang', l) } catch (e) {} }

export const GENRES = ['Action','Adventure','Comedy','Drama','Ecchi','Fantasy','Horror','Mahou Shoujo','Mecha','Music','Mystery','Psychological','Romance','Sci-Fi','Slice of Life','Sports','Supernatural','Thriller']
/** Scores are stored 0-100; show them as 0.0-10.0 everywhere. */
export const fmtScore = (s) => (s ? (s / 10).toFixed(1) : null)
export const formatLabel = (f) => ({ TV_SHORT: 'TV short', MOVIE: 'Movie', SPECIAL: 'Special', MUSIC: 'Music' }[f] || f || null)
export const STATUS_LABEL = { RELEASING: 'Airing', FINISHED: 'Finished', NOT_YET_RELEASED: 'Upcoming', CANCELLED: 'Cancelled', HIATUS: 'Hiatus' }

/**
 * True when a title is a movie / one-shot with a single episode — the UI then hides the episode list and Prev/Next.
 * A show that is still airing and only has 1 episode out so far is NOT single (more are coming), unless its announced total is 1.
 */
export function isSingleEpisode(a, eps) {
  if (!a) return false
  if (a.format === 'MOVIE') return true
  if (a.episodes === 1) return true
  if (a.episodes > 1) return false // known multi-episode show, even if its list came back short
  if (a.status === 'RELEASING' || a.status === 'NOT_YET_RELEASED') return false
  return a.status === 'FINISHED' && Array.isArray(eps) && eps.length === 1
}
/** Label for the single episode: "Movie", "OVA", "Special"… */
export const singleLabel = (a) => (a && a.format === 'MOVIE' ? 'Movie' : a && ['OVA', 'ONA', 'SPECIAL'].includes(a.format) ? a.format.charAt(0) + a.format.slice(1).toLowerCase() : 'Episode 1')

// ── episodes that haven't aired yet ──────────────────────────────────────────
const pad2 = (n) => String(n).padStart(2, '0')
/** Today's date in this browser as YYYY-MM-DD (the shape Kitsu / Jikan air dates come in). */
function localDay(d = new Date()) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) }

/** When an upcoming episode comes out, in ms (null = not announced). A date-only air date counts from that day's start. */
export function releaseAt(u) {
  if (!u) return null
  if (u.airingAt) return u.airingAt * 1000
  if (u.airdate) { const t = Date.parse(u.airdate + 'T00:00:00'); return isNaN(t) ? null : t }
  return null
}

/** The last of the list's upcoming episodes that has aired by `now` (0 = none): changes only when one comes out. */
export function airedUpTo(d, now = Date.now()) {
  let out = 0
  for (const u of (d && d.upcoming) || []) { const t = releaseAt(u); if (t && t <= now) out = u.number }
  return out
}

/**
 * The episode list as of `now`: { released, upcoming }. Anything that has aired since the list was fetched
 * (it is cached for a while) moves over to `released`, so a countdown that reaches zero unlocks the episode.
 */
export function splitEpisodes(d, now = Date.now()) {
  const eps = (d && d.episodes) || []
  const up = (d && d.upcoming) || []
  const out = airedUpTo(d, now)
  if (!out) return { released: eps, upcoming: up }
  const fresh = up.filter((u) => u.number <= out).map((u) => ({
    number: u.number, title: u.title || 'Episode ' + u.number, thumbnail: null,
    airdate: u.airdate || (u.airingAt ? localDay(new Date(u.airingAt * 1000)) : ''), description: '', filler: false,
  }))
  return { released: [...eps, ...fresh], upcoming: up.filter((u) => u.number > out) }
}

/** From the anime's details alone (before its episode list has loaded): episode `n` if it hasn't aired yet, else null. */
export function upcomingEpisode(a, n, now = Date.now()) {
  if (!a || !n) return null
  const nx = a.nextAiring
  const notYet = a.status === 'NOT_YET_RELEASED' || (a.status === 'RELEASING' && nx && nx.episode && n >= nx.episode)
  if (!notYet || (a.episodes && n > a.episodes)) return null
  const s = (a.schedule || []).find((x) => x.episode === n)
  const at = s ? s.airingAt : nx && nx.episode === n ? nx.airingAt : null
  if (at && at * 1000 <= now) return null
  return { number: n, title: '', airingAt: at || null, airdate: '' }
}

/** "Sat, Dec 12, 09:00 PM" — or just the day when only the date is known. */
export function airText(u) {
  const t = releaseAt(u)
  if (!t) return ''
  const o = u.airingAt ? { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' } : { weekday: 'short', month: 'short', day: 'numeric' }
  return new Date(t).toLocaleString([], o)
}

/** A duration in ms as "2d 4h", "3h 12m", "12m 5s" — `fine` adds one more unit ("2d 4h 31m", "3h 12m 5s"). */
export function untilText(ms, fine) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  const parts = d ? [d + 'd', h + 'h', m + 'm'] : h ? [h + 'h', m + 'm', sec + 's'] : m ? [m + 'm', sec + 's'] : [sec + 's']
  return parts.slice(0, fine ? 3 : 2).join(' ')
}
