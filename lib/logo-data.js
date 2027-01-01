// The tab icon and the in-page mark share the same silhouettes.
const BODY = 'M14 22.5 11.6 9.8c-.3-1.6 1.5-2.7 2.8-1.7L25.2 16.5h13.6l10.8-8.4c1.3-1 3.1.1 2.8 1.7L50 22.5c3.7 1.6 6 5.2 6 9.4v13.6c0 5.8-4.7 10.5-10.5 10.5h-27C12.7 56 8 51.3 8 45.5V31.9c0-4.2 2.3-7.8 6-9.4Z'
const PLAY = 'M27 29.6v14.8c0 1.2 1.3 1.9 2.3 1.3l12.3-7.4c1-.6 1-2 0-2.6l-12.3-7.4c-1-.6-2.3.1-2.3 1.3Z'

// Modern's face: the visor and its two eyes are separate so the in-page mark can blink and look around.
export const VISOR = 'M23 26H41C57 26 57 49 41 49H23C7 49 7 26 23 26Z'
export const EYES = [
  'M22 32a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3Z',
  'M37 31Q35 30 35 32.5v10q0 2.5 2 1.5l9-5q2-1.5 0-3Z',
]

export const MARKS = {
  classic: { body: BODY, detail: PLAY },
  modern: {
    body: 'M4 34 6 9Q6.4 3 12 6L25 15Q32 14 39 15L52 6Q57.6 3 58 9L60 34C62 51 51 59 32 59S2 51 4 34Z',
    detail: VISOR + EYES.join(''),
  },
}

export function favicon(style, color, contrast) {
  const { body, detail } = MARKS[style]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="${body}" fill="${color}"/><path d="${detail}" fill-rule="evenodd" fill="${contrast}"/></svg>`
  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}
