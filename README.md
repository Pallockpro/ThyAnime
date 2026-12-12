# ThyAnime site (standalone)

Next.js 14 + React + Tailwind + Framer Motion, exported as a **fully static site**. There is **no backend**:
the browser talks straight to public APIs, so it runs on GitHub Pages and keeps working when your own server is off.

| Job | Source (automatic fallback order) |
| --- | --- |
| Home rails, search, details | **AniList** → **Kitsu** → *YumeList (slot, off by default)* → **Jikan** (MyAnimeList) |
| Episode titles / thumbnails | **Kitsu** → **ani.zip** (TheTVDB + AniDB) → **Jikan** + *YumeList* + **TVmaze** → AniList `streamingEpisodes` → plain "Episode N" — each later source only fills episodes still missing a name |
| Video player | iframe servers: **MegaPlay** · **FilmU** · **MegaVid** · **Anixo** · **YumeList** · **Yozora** (your server, optional) |

Viewers pick a server under the player (choice is remembered). If your Yozora server is unreachable its
button is greyed out automatically — nothing else depends on it.

## Run locally
```bash
npm install
npm run dev        # http://localhost:3000
```

## Deploy on GitHub Pages
1. Push to `main`.
2. Repo → **Settings → Pages → Source: GitHub Actions**.
3. Every push to `main` builds and deploys → `https://USER.github.io/REPO/`.

Custom domain: add `public/CNAME` containing the domain, then set it in Settings → Pages.

### Optional repo Variables
Settings → Secrets and variables → Actions → **Variables**: `THY_SERVER` (use `off` to drop your server),
`FILMU_ANI`, `FILMU_MAL`, `YUMELIST_API`. All have defaults — see `.env.example`.

## Things to know
- **FilmU URL is unverified.** `embed.filmu.in` now redirects to `vidly.pro`. Open it, go to the *Anime* tab, copy the
  example URL and put it in `lib/servers.js` (`{id}` `{ep}` `{lang}` placeholders). MegaPlay, MegaVid, Anixo and YumeList URLs are verified against their docs.
- **YumeList** has no public docs I could find; `lib/yumelist.js` is a clearly-marked stub.
- Don't add `sandbox` to the player iframe — MegaPlay refuses sandboxed embeds.
- Rate limits: AniList ~90 req/min, Jikan 3 req/s & 60/min. Results are cached in memory + sessionStorage and
  Jikan calls are queued, so normal browsing stays well inside them.
- Episode numbers follow AniList's per-season numbering, which is what MegaPlay's `/stream/ani/` route expects.

## Accounts, settings & maintenance mode
- **Google sign-in** (Firebase Auth) — optional; the site works signed-out too.
- **Right-click menu** — custom context menu (navigation, link actions, copy/search selected text). Hold **Shift** + right-click for the browser's normal menu; inputs keep the native menu.
- **/lockemup** — hidden meme page (not linked anywhere): custom video player + a Back button; going back shows a 6‑second "just a meme page" notice on the home page.
- **/news/** — airing schedule (next 7 days, local time + countdown), upcoming new anime, and recently aired episodes. AniList only, no setup.
- **/settings/** — pick your default player server and default sub/dub. Saved on the device, and synced to your
  account (Realtime Database `users/<uid>/settings`) when signed in.
- **Watch history** ("Continue watching") — saved on the device for everyone; when signed in it is also saved to the account
  (`users/<uid>/history`), merged on first sign-in, and cleared from the browser on sign-out.
- **Live visitors counter** (Settings page) — real-time count of distinct browsers on the site right now, via Firebase presence
  (`presence/<visitor>/<tab>` + `onDisconnect`). Several tabs in one browser count once. Needs the updated database rules.
- **Data source** (Settings) — Automatic (AniList → Kitsu → YumeList → Jikan) or pick one first; the rest stay as fallbacks. Synced to the account.
- **Logo** — `components/Logo.js` (inline SVG, follows the theme colours) and the tab icon (`lib/logo-data.js`, switches with the theme); `public/logo.svg` is a standalone copy, `app/apple-icon.png` is the iPhone home-screen icon.
- **Site theme** — Settings → Site theme: **Mono theme** (black, white & gray, the default), **Slime theme** (cyan & blue) or **OG site theme** (the original pink & purple). All colours are CSS variables in `app/globals.css` (`[data-theme='mono']`, `:root` = Slime, `[data-theme='og']`), chosen per device (`localStorage` `thy_theme`, see `lib/theme.js`). Text and icons on accent-coloured buttons use `text-on-accent` (white on Slime/OG, black on Mono).
- **Browse** (`app/search/page.js`) — infinite scroll: the next page loads automatically before you reach the bottom, and only full rows are shown while more are coming, so there are no half-empty rows.
- **Site banner** — `config/banner` in Firebase: `Text` (+ `Text2`…`Text5`), `Visible` and `rotations` (true/false). Off = shows `Text` only; on = rotates through the non-blank texts every 10 s and loops. The X hides it for 1 hour (per browser).
- **Maintenance mode** — toggle `config/maintenance/enabled` in the Firebase console. Admin emails can bypass it.

One-time Firebase setup steps are in **`firebase/README.md`** (enable Google provider, authorized domains, rules, maintenance node).

## YumeList provider (backup data source)
`lib/yumelist.js` talks to your self-hosted YumeList API (default `https://doubling-supreme-resurrect.ngrok-free.dev`; change with the
`YUMELIST_API` repo Variable, or set it to `off` to disable). It supplies home rails, search, details (+ relations / recommendations) and
episode lists, is throttled to ~55 requests/min (limit is 80), retries on 429/503, and is skipped for a minute if unreachable.
**Your YumeList server must allow this site's origin in CORS** (`https://thyanime.me`, `https://pallockpro.github.io`) and the request header
`ngrok-skip-browser-warning`, because browsers call it directly. It is read-only.
