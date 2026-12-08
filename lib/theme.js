// ─────────────────────────────────────────────────────────────────────────────
// Site colour themes.  The colours themselves live in app/globals.css as CSS variables:
//   [data-theme="mono"]   → Mono theme (black, white & gray)  — the default
//   [data-theme="slime"]  → Slime theme (cyan + blue)
//   [data-theme="og"]     → OG site theme (the original pink + purple)
// The choice is saved in this browser (localStorage "thy_theme") and applied to <html data-theme="…">.
// Anyone who never picked a theme gets the default; anyone who picked one keeps it.
// ─────────────────────────────────────────────────────────────────────────────
import { FAVICONS } from './logo-data'

export const THEMES = [
  { key: 'mono', name: 'Mono theme', note: 'Clean black, white & gray.', swatch: ['#ffffff', '#71717a'], bar: '#080809' },
  { key: 'slime', name: 'Slime theme', note: 'Cyan & blue accent.', swatch: ['#4fd5ff', '#3b82f6'], bar: '#080809' },
  { key: 'og', name: 'OG site theme', note: 'The original pink & purple accent.', swatch: ['#ff8fb8', '#8b5cf6'], bar: '#080809' },
]
export const DEFAULT_THEME = 'mono'
const KEY = 'thy_theme'
const known = (k) => THEMES.some((t) => t.key === k)

export function getTheme() {
  try { const k = localStorage.getItem(KEY); return known(k) ? k : DEFAULT_THEME } catch (e) { return DEFAULT_THEME }
}

export function applyTheme(key) {
  const t = THEMES.find((x) => x.key === key) || THEMES[0]
  document.documentElement.setAttribute('data-theme', t.key)
  const m = document.querySelector('meta[name="theme-color"]')
  if (m) m.setAttribute('content', t.bar)
  // tab icon: the logo in this theme's colours
  const fav = FAVICONS[t.key] || FAVICONS[DEFAULT_THEME]
  document.querySelectorAll('link[rel~="icon"]').forEach((l) => {
    const type = (l.getAttribute('type') || '').toLowerCase()
    l.setAttribute('href', type.indexOf('svg') >= 0 ? fav.svg : fav.png)
  })
}

export function setTheme(key) {
  const t = THEMES.find((x) => x.key === key) || THEMES[0]
  try { localStorage.setItem(KEY, t.key) } catch (e) {}
  applyTheme(t.key)
  return t.key
}

// Tiny script run before the first paint (see app/layout.js) so the page never flashes the wrong colours.
export const THEME_BOOT =
  "try{var t=localStorage.getItem('thy_theme');if(" + JSON.stringify(THEMES.map((x) => x.key)) + ".indexOf(t)<0)t='" + DEFAULT_THEME + "';" +
  "document.documentElement.setAttribute('data-theme',t);" +
  "var m=document.querySelector('meta[name=\"theme-color\"]');if(m)m.setAttribute('content','#080809')}" +
  "catch(e){document.documentElement.setAttribute('data-theme','" + DEFAULT_THEME + "')}"
