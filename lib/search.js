// ─────────────────────────────────────────────────────────────────────────────
// Smarter anime search — the pieces that don't talk to the network (lib/api.js does that).
//
//   • spelling: each word of the query is checked against a word list built from popular titles + AniList's tags and
//     genres, so "villaness" → "villainess", "attack on titen" → "attack on titan", "solo levling" → "solo leveling"
//   • related:  a query that names a tag or genre ("villainess", "isekai", "romcom", "slice of life") also brings in
//     popular anime with that tag / genre, after the ones whose title matches
//   • ranking:  exact title first, then titles that start with the query, then titles holding every word (popular
//     first), then close (fuzzy) matches, then the related ones
// ─────────────────────────────────────────────────────────────────────────────

/** lower-case, accents off, punctuation → spaces (letters / digits of every script are kept, so 日本語 still works) */
export function norm(s) {
  return String(s || '')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’`´]/g, '')                       // "journey's" → "journeys", "re:zero" stays two words below
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}
export const words = (s) => (s ? s.split(' ').filter(Boolean) : [])

/** Damerau–Levenshtein (optimal string alignment) distance, giving up past `max` */
export function editDistance(a, b, max = 3) {
  if (a === b) return 0
  const la = a.length, lb = b.length
  if (Math.abs(la - lb) > max) return max + 1
  let prev2 = null
  let prev = Array.from({ length: lb + 1 }, (_, j) => j)
  for (let i = 1; i <= la; i++) {
    const cur = [i]
    let rowMin = i
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1)
      cur.push(v)
      if (v < rowMin) rowMin = v
    }
    if (rowMin > max) return max + 1
    prev2 = prev
    prev = cur
  }
  return prev[lb]
}

/** how alike two words are, 0..1 (a word being typed counts: "frier" ≈ "frieren") */
export function wordSim(q, t) {
  if (q === t) return 1
  if (q.length >= 3 && t.startsWith(q)) return 0.9
  const L = Math.max(q.length, t.length)
  if (L < 4) return 0
  const d = editDistance(q, t, 3)
  return d > 3 ? 0 : 1 - d / L
}

// ── vocabulary: words people search for, and the tags / genres a query can name ──
// A few words that are not always in the popular-titles list but get searched (and misspelled) a lot.
const EXTRA_WORDS = 'villainess villain reincarnated reincarnation isekai otome demon slayer hero heroes academia titan leveling piece ' +
  'jujutsu kaisen chainsaw naruto shippuden boruto bleach hunter dragon ball frieren spy family classroom elite overlord ' +
  'slime sword online princess knight witch magic school romance comedy kingdom assassin vampire zombie mecha idol ' +
  'detective conan pokemon digimon gundam evangelion haikyuu kuroko basketball volleyball soccer baseball tennis ' +
  'yakuza ninja samurai pirate wizard sorcerer sorceress healer saint duke duchess daughter fiance marriage wedding ' +
  'housewife maid butler teacher student girlfriend boyfriend sister brother apocalypse survival dungeon guild ' +
  'adventurer level skill cheat strongest weakest farming cooking restaurant'
// Words that say "anime" rather than what kind of anime.
const FILLER = new Set(['anime', 'animes', 'show', 'shows', 'series', 'movie', 'movies', 'best', 'good', 'top', 'new', 'with', 'and', 'the', 'a', 'an'])
// Shorthand people type for a genre / tag.
const ALIASES = {
  romcom: { genres: ['Romance', 'Comedy'] },
  'rom com': { genres: ['Romance', 'Comedy'] },
  sol: { genres: ['Slice of Life'] },
  'slice of life': { genres: ['Slice of Life'] },
  scifi: { genres: ['Sci-Fi'] },
  'sci fi': { genres: ['Sci-Fi'] },
  'magical girl': { genres: ['Mahou Shoujo'] },
  'magical girls': { genres: ['Mahou Shoujo'] },
  shonen: { tags: ['Shounen'] },
  shounen: { tags: ['Shounen'] },
  shojo: { tags: ['Shoujo'] },
  shoujo: { tags: ['Shoujo'] },
  bl: { tags: ["Boys' Love"] },
  'boys love': { tags: ["Boys' Love"] },
  gl: { tags: ['Yuri'] },
  'girls love': { tags: ['Yuri'] },
  cgdct: { tags: ['Cute Girls Doing Cute Things'] },
  otome: { tags: ['Otome Game'] },
  'otome game': { tags: ['Otome Game'] },
  villainess: { tags: ['Villainess'] },
  villainesses: { tags: ['Villainess'] },
  reincarnated: { tags: ['Reincarnation'] },
  vampires: { tags: ['Vampire'] },
  zombies: { tags: ['Zombie'] },
  ninjas: { tags: ['Ninja'] },
  samurais: { tags: ['Samurai'] },
}

/**
 * Builds the word list used for spelling fixes and tag / genre matching.
 * titles: [[english, romaji, ...synonyms]] of popular anime; tags / genres: AniList's names.
 */
export function buildLexicon({ titles = [], tags = [], genres = [] } = {}) {
  const count = new Map()
  const add = (w, n = 1) => { if (w.length >= 3 && !/^\d+$/.test(w)) count.set(w, (count.get(w) || 0) + n) }
  for (const names of titles) {
    const seen = new Set()
    for (const s of names || []) for (const w of words(norm(s))) if (!seen.has(w)) { seen.add(w); add(w) }
  }
  for (const t of tags) for (const w of words(norm(t))) add(w, 3)
  for (const g of genres) for (const w of words(norm(g))) add(w, 3)
  for (const w of words(EXTRA_WORDS)) add(w, 2)
  const byNorm = new Map()
  for (const t of tags) byNorm.set(norm(t), { kind: 'tag', name: t })
  for (const g of genres) byNorm.set(norm(g), { kind: 'genre', name: g })
  return { count, byNorm, tags: new Set(tags), genres: new Set(genres) }
}

/** The query with misspelled words swapped for the closest known word (or null when nothing changed). */
export function correctQuery(qn, lex) {
  if (!lex || !qn) return null
  let changed = false
  const out = words(qn).map((w) => {
    if (w.length < 4 || /\d/.test(w) || lex.count.has(w) || /[^a-z]/.test(w)) return w
    const max = w.length >= 7 ? 2 : 1
    let best = null, bestD = max + 1, bestN = 0
    for (const [cand, n] of lex.count) {
      if (Math.abs(cand.length - w.length) > max || cand[0] !== w[0] && cand[1] !== w[1]) continue
      const d = editDistance(w, cand, max)
      if (d < bestD || (d === bestD && n > bestN)) { best = cand; bestD = d; bestN = n }
    }
    if (best && bestD <= max) { changed = true; return best }
    return w
  })
  return changed ? out.join(' ') : null
}

/**
 * Tags / genres the query names — the whole query ("villainess", "slice of life"), a known shorthand ("romcom"),
 * or one of its words ("villainess romance" → Villainess + Romance). Only names that really exist are returned.
 */
export function relatedFilters(qn, lex) {
  const tags = new Set(), genres = new Set()
  if (!lex || !qn) return null
  const put = (kind, name) => {
    if (kind === 'tag' && lex.tags.has(name)) tags.add(name)
    if (kind === 'genre' && lex.genres.has(name)) genres.add(name)
  }
  const take = (phrase) => {
    const a = ALIASES[phrase]
    if (a) { (a.tags || []).forEach((n) => put('tag', n)); (a.genres || []).forEach((n) => put('genre', n)); return true }
    const hit = lex.byNorm.get(phrase) || lex.byNorm.get(phrase.replace(/s$/, ''))
    if (hit) { put(hit.kind, hit.name); return true }
    return false
  }
  if (!take(qn)) {
    const ws = words(qn)
    // longest phrases first, so "slice of life" wins over "life"
    const used = new Array(ws.length).fill(false)
    for (let len = Math.min(4, ws.length); len >= 1; len--) {
      for (let i = 0; i + len <= ws.length; i++) {
        if (used.slice(i, i + len).some(Boolean)) continue
        const phrase = ws.slice(i, i + len).join(' ')
        if (len === 1 && phrase.length < 4) continue          // "of", "the", "bl" alone inside a title search: too loose
        if (take(phrase)) for (let k = i; k < i + len; k++) used[k] = true
      }
    }
    // a title search that only happens to contain a tag word ("my next life as a villainess" → no) needs most of the
    // query to be tags; filler like "anime" / "shows" doesn't count either way ("romance anime" → Romance)
    const covered = used.filter(Boolean).length
    const meaningful = ws.filter((w, i) => used[i] || !FILLER.has(w)).length
    if (covered && covered < Math.ceil(meaningful * 0.6)) return null
  }
  if (!tags.size && !genres.size) return null
  return { tags: [...tags].slice(0, 3), genres: [...genres].slice(0, 2) }
}

// ── ranking ──
/** how well one title matches the query (normalised forms): 1200 exact … 900 starts with it … 700 has every word … */
export const EXACT = 1100
export function titleScore(qn, qw, tn) {
  if (!tn || !qn) return 0
  if (tn === qn) return 1200
  const tnc = tn.replace(/ /g, ''), qnc = qn.replace(/ /g, '')
  if (tnc === qnc) return 1180                                     // "re zero" ↔ "rezero"
  const tw = words(tn)
  if (tn.startsWith(qn + ' ')) return 900 - Math.min(40, (tw.length - qw.length) * 4)
  if (tn.startsWith(qn) || tnc.startsWith(qnc)) return 860 - Math.min(40, (tw.length - qw.length) * 4)
  const tset = new Set(tw)
  if (qw.every((w) => tset.has(w))) {
    const phrase = (' ' + tn + ' ').includes(' ' + qn + ' ')
    return 700 + (phrase ? 60 : 0) - Math.min(24, (tw.length - qw.length) * 2)
  }
  if (tn.includes(qn) || tnc.includes(qnc)) return 640
  // fuzzy: every query word against its best title word
  const sims = qw.map((w) => { let b = 0; for (const t of tw) { const s = wordSim(w, t); if (s > b) b = s; if (b === 1) break } return b })
  const avg = sims.reduce((x, y) => x + y, 0) / (sims.length || 1)
  const min = Math.min(...sims)
  if (min >= 0.74) return 420 + Math.round(220 * avg) - Math.min(40, Math.max(0, tw.length - qw.length) * 3)
  const hit = sims.filter((s) => s >= 0.74).length / (sims.length || 1)
  return Math.round(360 * hit * avg)
}

/** every name an AniList media goes by, normalised */
export const namesOf = (m) => {
  const t = m.title || {}
  return [t.english, t.romaji, t.native, ...(m.synonyms || [])].filter(Boolean).map(norm)
}

/**
 * Orders the merged results of all the queries for one search.
 * entries: [{ media, from: 's' | 'c' | 'r' | 'w', pos }] — s = the query as typed, c = spelling-fixed, r = related
 * (tag / genre), w = word-by-word last resort. Returns the media, best first, each once.
 */
export function rankMedia(entries, qn, cq) {
  const qw = words(qn), cw = cq ? words(cq) : null
  const best = new Map()
  for (const e of entries) {
    const m = e.media
    if (!m || m.id == null) continue
    const names = namesOf(m)
    let s = 0
    for (const n of names) {
      s = Math.max(s, titleScore(qn, qw, n))
      if (cw) s = Math.max(s, titleScore(cq, cw, n) * 0.97)
    }
    // AniList's own order says something too (synonyms / native titles it matched that we can't see)
    if (e.from === 's') s = Math.max(s, 380 - e.pos * 6)
    if (e.from === 'c') s = Math.max(s, 360 - e.pos * 6)
    if (e.from === 'r') s = Math.max(s, 300)                     // related: under the real title matches
    if (e.from === 'w' && s < 420) s = -1                        // last resort finds: only good look-alikes
    // within a tier the well-known show leads; never enough to lift a title over a better-matching tier's
    const pop = Math.min(100, Math.log10((m.popularity || 0) + 1) * 18)
    const score = s + pop
    const prev = best.get(m.id)
    if (!prev || score > prev.score) best.set(m.id, { media: m, score, s })
  }
  return [...best.values()].filter((x) => x.s >= 0).sort((a, b) => b.score - a.score).map((x) => x.media)
}

const SORT_KEY = {
  POPULARITY_DESC: (m) => m.popularity || 0,
  TRENDING_DESC: (m) => m.trending || 0,
  SCORE_DESC: (m) => m.averageScore || 0,
  FAVOURITES_DESC: (m) => m.favourites || 0,
  START_DATE_DESC: (m) => { const d = m.startDate || {}; return (d.year || 0) * 10000 + (d.month || 0) * 100 + (d.day || 0) },
}
/** with a sort picked in the UI: the merged results in that order instead */
export function sortMedia(list, sort) {
  const k = SORT_KEY[sort]
  return k ? list.slice().sort((a, b) => k(b) - k(a)) : list
}

/**
 * cards from the backup providers (no popularity numbers to weigh): exact titles first, then the other title
 * matches, then the rest — each group in the provider's own order, which already leans on popularity
 */
export function rankCards(cards, qn) {
  if (!qn) return cards
  const qw = words(qn)
  const tier = (s) => (s >= EXACT ? 2 : s >= 640 ? 1 : 0)
  return cards
    .map((c, i) => ({ c, i, t: tier(Math.max(0, ...[c.title, c.romaji, c.native].filter(Boolean).map((n) => titleScore(qn, qw, norm(n))))) }))
    .sort((a, b) => b.t - a.t || a.i - b.i)
    .map((x) => x.c)
}
