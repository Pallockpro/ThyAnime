import Link from 'next/link'
import Logo, { Wordmark } from './Logo'

const COLS = [
  ['Browse', [['Trending', '/search/?sort=TRENDING_DESC'], ['Popular', '/search/?sort=POPULARITY_DESC'], ['Top rated', '/search/?sort=SCORE_DESC'], ['Movies', '/search/?format=MOVIE']]],
  ['Site', [['Schedule', '/news/'], ['Settings', '/settings/'], ['Search', '/search/']]],
  ['Data', [['AniList', 'https://anilist.co'], ['Kitsu', 'https://kitsu.app'], ['Jikan', 'https://jikan.moe']]],
]

export default function Footer() {
  return (
    <footer className="relative z-10 mt-16 border-t border-white/[.06] bg-panel/60">
      {/* Modern: the cat looks over the edge of the footer */}
      <div className="peek" aria-hidden="true"><Logo size={92} /></div>
      <div className="mx-auto flex max-w-[1600px] flex-col gap-8 px-4 py-10 sm:px-6 modern:px-[var(--gutter)] md:flex-row md:justify-between">
        <div className="max-w-sm">
          <Wordmark size={30} />
          <p className="mt-3 text-xs leading-relaxed text-zinc-500">
            ThyAnime hosts no video files. Players are provided by third-party servers. Metadata from AniList, with Kitsu,
            YumeList and Jikan (MyAnimeList) as backups.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {COLS.map(([head, links]) => (
            <div key={head}>
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">{head}</p>
              <ul className="mt-3 space-y-2 text-sm">
                {links.map(([name, href]) => (
                  <li key={name}>
                    {href.startsWith('http')
                      ? <a href={href} target="_blank" rel="noreferrer" className="text-zinc-500 transition-colors hover:text-white">{name}</a>
                      : <Link href={href} className="text-zinc-500 transition-colors hover:text-white">{name}</Link>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-white/[.05]">
        <p className="mx-auto max-w-[1600px] px-4 py-4 text-xs text-zinc-600 sm:px-6 modern:px-[var(--gutter)]">© {new Date().getFullYear()} ThyAnime</p>
      </div>
    </footer>
  )
}
