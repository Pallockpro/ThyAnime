import { favicon } from './logo-data'

// The layout, accent and brightness can each be changed without resetting the others.
export const THEMES = [
  { key: 'silver', name: 'Silver', swatch: ['#dce1e8', '#89929e'] },
  { key: 'mono', name: 'Mono', swatch: ['#ffffff', '#151515'] },
  { key: 'slime', name: 'Slime', swatch: ['#4fd5ff', '#3b82f6'] },
  { key: 'og', name: 'OG', swatch: ['#ff8fb8', '#8b5cf6'] },
]
export const DEFAULTS = { ui: 'modern', theme: 'silver', mode: 'system' }
const CLASSIC = { ui: 'classic', theme: 'mono', mode: 'dark' }
const KEYS = { ui: 'thy_ui', theme: 'thy_theme', mode: 'thy_mode' }
const MODES = ['system', 'light', 'dark']
const DARK = '(prefers-color-scheme: dark)'

// Keep changes working for this tab even if storage is unavailable.
const temporary = {}
function read(key) {
  if (key in temporary) return temporary[key]
  try { return localStorage.getItem(KEYS[key]) } catch { return null }
}

export function getAppearance() {
  const defaults = read('ui') === 'classic' ? CLASSIC : DEFAULTS
  const theme = read('theme')
  const mode = read('mode')
  return {
    ui: defaults.ui,
    theme: THEMES.some(t => t.key === theme) ? theme : defaults.theme,
    mode: MODES.includes(mode) ? mode : defaults.mode,
  }
}

function applyAppearance({ ui, theme, mode }) {
  const root = document.documentElement
  root.dataset.ui = ui
  root.dataset.theme = theme
  root.dataset.mode = mode === 'system' ? (matchMedia(DARK).matches ? 'dark' : 'light') : mode
  const css = getComputedStyle(root)
  const color = (name) => 'rgb(' + css.getPropertyValue(name).trim() + ')'
  const icon = document.querySelector('link[rel="icon"][type="image/svg+xml"]')
  if (icon) icon.href = favicon(ui, color('--b500'), color('--on-accent'))
  const bar = document.querySelector('meta[name="theme-color"]')
  if (bar) bar.content = color('--ink')
}

export function setAppearance(key, value) {
  try {
    localStorage.setItem(KEYS[key], value)
    delete temporary[key]
  } catch { temporary[key] = value }
  const next = getAppearance()
  applyAppearance(next)
  return next
}

export function watchAppearance() {
  const system = matchMedia(DARK)
  const sync = () => applyAppearance(getAppearance())
  sync()
  system.addEventListener('change', sync)
  return () => system.removeEventListener('change', sync)
}

// Set the background before React mounts, including on a first visit.
export const THEME_BOOT = `(function(){
  var root = document.documentElement.dataset;
  try {
    var defaults = localStorage.getItem('${KEYS.ui}') === 'classic' ? ${JSON.stringify(CLASSIC)} : ${JSON.stringify(DEFAULTS)};
    var theme = localStorage.getItem('${KEYS.theme}');
    var mode = localStorage.getItem('${KEYS.mode}');
    root.ui = defaults.ui;
    root.theme = ${JSON.stringify(THEMES.map(t => t.key))}.includes(theme) ? theme : defaults.theme;
    if (!${JSON.stringify(MODES)}.includes(mode)) mode = defaults.mode;
    root.mode = mode === 'system' ? (matchMedia('${DARK}').matches ? 'dark' : 'light') : mode;
  } catch (e) {}
})()`
