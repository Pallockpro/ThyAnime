import './globals.css'
import { Inter, Barlow_Condensed } from 'next/font/google'
import AuthProvider from '../components/AuthProvider'
import AppShell from '../components/AppShell'
import MonetagAds from '../components/MonetagAds'
import { DEFAULTS, THEME_BOOT } from '../lib/theme'
import { favicon } from '../lib/logo-data'

const inter = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' })

const display = Barlow_Condensed({ subsets: ['latin'], weight: '700', variable: '--font-display', display: 'swap' })

export const metadata = {
  title: 'ThyAnime — watch anime online',
  description: 'Search and stream anime. Powered by AniList with Kitsu, YumeList and Jikan (MyAnimeList) backups.',
  icons: { icon: [
    { url: (process.env.NEXT_PUBLIC_BASE_PATH || '') + '/apple-icon.png', type: 'image/png', sizes: '180x180' },
    { url: favicon(DEFAULTS.ui, '#dce1e8', '#101114'), type: 'image/svg+xml', sizes: 'any' },
  ] },
}
export const viewport = { themeColor: '#0d0e11' }

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-ui={DEFAULTS.ui} data-theme={DEFAULTS.theme} data-mode="dark" className={inter.variable + ' ' + display.variable} suppressHydrationWarning>
      <body className="min-h-screen bg-ink text-zinc-100 antialiased">
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        <MonetagAds />
        <AuthProvider>
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </body>
    </html>
  )
}
