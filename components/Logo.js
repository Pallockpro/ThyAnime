// The ThyAnime logo: a little TV with cat ears and a play button.
// The body follows the site theme's accent (Mono = white, Slime = cyan/blue, OG = pink) through the CSS variables in app/globals.css.
// Tab icons and the iPhone icon are generated from the same shape (lib/logo-data.js, app/apple-icon.png, public/logo.svg).
// `sparkle` / `bubbles` are accepted for older call sites and ignored.
const BODY = 'M14 22.5 11.6 9.8c-.3-1.6 1.5-2.7 2.8-1.7L25.2 16.5h13.6l10.8-8.4c1.3-1 3.1.1 2.8 1.7L50 22.5c3.7 1.6 6 5.2 6 9.4v13.6c0 5.8-4.7 10.5-10.5 10.5h-27C12.7 56 8 51.3 8 45.5V31.9c0-4.2 2.3-7.8 6-9.4Z'
const PLAY = 'M27 29.6v14.8c0 1.2 1.3 1.9 2.3 1.3l12.3-7.4c1-.6 1-2 0-2.6l-12.3-7.4c-1-.6-2.3.1-2.3 1.3Z'

// eslint-disable-next-line no-unused-vars
export default function Logo({ size = 28, className = '', title, sparkle, bubbles }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className}
      role={title ? 'img' : undefined} aria-label={title || undefined} aria-hidden={title ? undefined : true} focusable="false">
      <path d={BODY} style={{ fill: 'rgb(var(--b500))' }} />
      <path d={PLAY} style={{ fill: 'rgb(var(--on-accent))' }} />
    </svg>
  )
}

/** Logo + "ThyAnime" wordmark, used in the navbar and footer. */
export function Wordmark({ size = 30, className = '' }) {
  return (
    <span className={'flex items-center gap-2 ' + className}>
      <Logo size={size} title="ThyAnime" />
      <span className="text-[1.2rem] font-extrabold tracking-tight">Thy<span className="text-blossom-400">Anime</span></span>
    </span>
  )
}
