import { MARKS } from '../lib/logo-data'

export default function Logo({ size = 28, className = '', title }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className}
      role={title ? 'img' : undefined} aria-label={title} aria-hidden={!title} focusable="false">
      {Object.entries(MARKS).map(([style, mark]) => (
        <g key={style} className={style === 'modern' ? 'hidden modern:block' : 'modern:hidden'}>
          <path d={mark.body} className="fill-blossom-500" />
          <path d={mark.detail} fillRule="evenodd" className="fill-on-accent" />
        </g>
      ))}
    </svg>
  )
}

export function Wordmark({ size = 30, className = '' }) {
  return (
    <span className={'flex items-center gap-2 ' + className}>
      <Logo size={size} className="modern:h-9 modern:w-9 modern:max-[360px]:h-7 modern:max-[360px]:w-7" />
      <span className="text-[1.2rem] font-extrabold tracking-tight modern:text-[1.375rem] modern:tracking-[-.055em] modern:max-[360px]:text-lg">Thy<span className="text-blossom-400">Anime</span></span>
    </span>
  )
}
