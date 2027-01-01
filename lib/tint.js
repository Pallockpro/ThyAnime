// Modern takes its colour from the artwork: AniList gives every cover a dominant colour, and this turns it into an
// accent that stays readable on a dark page and on a light one. Used through the `.art` scope in app/modern.css.

const cache = new Map()

const channel = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)

function toHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2
  if (!d) return [0, 0, l]
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l]
}
function toRgb(h, s, l) {
  const f = (n) => {
    const k = (n + h / 30) % 12
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return [f(0), f(8), f(4)]
}

function shades(color) {
  const m = /^#([0-9a-f]{6})$/i.exec(color || '')
  if (!m) return null
  const n = parseInt(m[1], 16)
  const [h, s] = toHsl(n >> 16, (n >> 8) & 255, n & 255)
  if (s < 0.12) return null // a grey cover has no colour to borrow
  const sat = Math.min(0.88, Math.max(0.5, s))
  let l = 0.58
  while (l < 0.86 && luminance(toRgb(h, sat, l)) < 0.38) l += 0.02
  let k = 0.5
  while (k > 0.14 && luminance(toRgb(h, sat, k)) > 0.12) k -= 0.02
  return { '--cover-d': toRgb(h, sat, l).join(' '), '--cover-l': toRgb(h, sat, k).join(' ') }
}

/** Props for an element whose accent should follow an anime's cover: <section {...art(a.color, 'my-class')}> */
export function art(color, className = '') {
  if (!cache.has(color)) cache.set(color, shades(color))
  const style = cache.get(color)
  return style ? { className: 'art ' + className, style } : { className }
}
