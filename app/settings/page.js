'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { Check, LogOut, Pencil, Server, Languages, User, History, Users, Database, PanelsTopLeft, Monitor, Moon, Sun, UserRound, AlertTriangle } from 'lucide-react'
import { useAuth } from '../../components/AuthProvider'
import Avatar from '../../components/Avatar'
import ProfileEditor from '../../components/ProfileEditor'
import { SERVERS } from '../../lib/servers'
import { useServerStatus } from '../../lib/useServerStatus'
import { SOURCES } from '../../lib/api'
import { yume } from '../../lib/yumelist'
import { getDb } from '../../lib/firebase'
import { watchOnlineCount } from '../../lib/presence'
import { THEMES, DEFAULTS, getAppearance, setAppearance } from '../../lib/theme'

const GoogleG = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
  </svg>
)

function Section({ icon: Icon, title, hint, children }) {
  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="preference-section glass rounded-2xl p-5 sm:p-6">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Icon size={18} className="text-blossom-400" /> {title}</h2>
        {hint ? <p className="mt-1 text-sm text-zinc-400">{hint}</p> : null}
      </div>
      <div className="preference-body mt-4 min-w-0">{children}</div>
    </motion.section>
  )
}

function LayoutPreview({ classic }) {
  if (!classic) return (
    <svg viewBox="0 0 240 88" className="w-full rounded-md bg-ink ring-1 ring-white/10" aria-hidden="true">
      <rect x="8" y="5" width="25" height="5" rx="1" fill="currentColor" />
      <rect x="92" y="5" width="52" height="5" rx="1" className="fill-white/20" />
      <rect x="208" y="5" width="24" height="5" rx="1" className="fill-white/20" />
      <rect x="8" y="15" width="224" height="42" rx="3" className="fill-zinc-600" />
      <path className="fill-zinc-500" d="M70 57 126 26l18 13 34-20 54 31v7Z" />
      <path className="fill-zinc-100" d="M16 36h58v6H16z" />
      <rect x="16" y="46" width="21" height="6" rx="1" fill="currentColor" />
      <g transform="translate(5.5) skewX(-9)">
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={172 + i * 7 + (i > 1 ? 9 : 0)} y="33" width={i === 1 ? 14 : 5} height="19" rx="1" className={i === 1 ? 'fill-zinc-100' : 'fill-zinc-300'} opacity={i === 1 ? 1 : 0.55} />)}
      </g>
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={8 + i * 32} y="63" width="28" height="36" rx="2" className="fill-white/15" />)}
      {[0, 1, 2].map((i) => <rect key={i} x="170" y={63 + i * 10} width="62" height="8" rx="2" className="fill-white/15" />)}
    </svg>
  )
  return (
    <svg viewBox="0 0 240 88" className="w-full rounded-md bg-ink ring-1 ring-white/10" aria-hidden="true">
      <rect x="10" y="6" width="28" height="4" rx="2" fill="currentColor" />
      <rect x="194" y="5" width="36" height="6" rx="3" className="fill-white/20" />
      <svg x="10" y="16" width="220" height="35" overflow="hidden">
        <rect width="100%" height="100%" className="fill-white/10" />
        <circle cx="158" cy="20" r="13" fill="currentColor" opacity=".8" />
        <path className="fill-zinc-500" d="M92 42 136 15 166 32 210 7 240 33V42Z" />
        <path className="fill-zinc-600" d="M132 42 169 20 183 26 228 6 240 12V42Z" />
        <rect x="190" y="6" width="16" height="23" rx="2" className="fill-zinc-200" />
        <rect x="12" y="10" width="56" height="5" rx="2" className="fill-zinc-100" />
        <rect x="12" y="20" width="26" height="8" rx="2" fill="currentColor" />
      </svg>
      {Array.from({ length: 5 }, (_, i) => (
        <rect key={i} x={10 + i * 32} y="62" width="28" height="32" rx="3" className="fill-white/15" />
      ))}
      <rect x="170" y="57" width="60" height="36" rx="3" className="fill-white/10" />
    </svg>
  )
}

function Appearance({ onSave }) {
  const [{ ui, theme, mode, motion: movement }, setPreferences] = useState(DEFAULTS)
  useEffect(() => { setPreferences(getAppearance()) }, [])

  function choose(key, value) {
    setPreferences(setAppearance(key, value))
    onSave()
  }

  const choice = (on) => 'rounded-xl border p-2 text-sm font-semibold transition ' +
    (on ? 'border-blossom-500 bg-blossom-500/10 text-white' : 'border-white/10 text-zinc-300 hover:border-white/30')

  return (
    <Section icon={PanelsTopLeft} title="Appearance" hint="Your choices apply immediately on this device.">
      <fieldset>
        <legend className="mb-2.5 text-sm font-semibold">Interface style</legend>
        <div className="grid grid-cols-2 gap-3">
          {[['modern', 'Modern'], ['classic', 'Classic']].map(([key, label]) => (
            <button key={key} type="button" aria-label={label} aria-pressed={ui === key} onClick={() => choose('ui', key)} className={choice(ui === key)}>
              <span className={ui === key ? 'text-blossom-400' : 'text-zinc-400'}><LayoutPreview classic={key === 'classic'} /></span>
              <span className="flex items-center gap-2 px-1 pb-1 pt-3">
                {label}
                {key === DEFAULTS.ui && <span className="hidden text-xs font-normal text-zinc-400 sm:inline">Default</span>}
                {ui === key && <Check size={17} className="ml-auto text-blossom-400" />}
              </span>
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-5">
        <legend className="mb-2.5 text-sm font-semibold">Display mode</legend>
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {[['system', 'System', Monitor], ['light', 'Light', Sun], ['dark', 'Dark', Moon]].map(([key, label, Icon]) => (
            <button key={key} type="button" aria-pressed={mode === key} onClick={() => choose('mode', key)}
              className={choice(mode === key) + ' flex min-h-11 items-center justify-center gap-1.5 max-sm:flex-col sm:gap-2.5'}>
              <Icon size={17} /> {label}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-5">
        <legend className="mb-2.5 text-sm font-semibold">Site theme</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {THEMES.map(({ key, name, swatch }) => (
            <button key={key} type="button" aria-pressed={theme === key} onClick={() => choose('theme', key)}
              className={choice(theme === key) + ' flex min-h-11 items-center gap-2.5 sm:px-3'}>
              <span className="h-5 w-5 shrink-0 rounded-full ring-1 ring-inset ring-white/10" style={{ background: 'linear-gradient(135deg,' + swatch[0] + ' 50%,' + swatch[1] + ' 50%)' }} />
              {name}
              {theme === key && <Check size={16} className="ml-auto text-blossom-400" />}
            </button>
          ))}
        </div>
      </fieldset>
      {ui === 'modern' ? (
        <fieldset className="mt-5">
          <legend className="mb-2.5 text-sm font-semibold">Motion</legend>
          <div className="grid grid-cols-2 gap-3">
            {[['full', 'Full', 'Panning artwork, tilting posters, the blinking cat.'], ['calm', 'Calm', 'Things stay still unless you click them.']].map(([key, label, note]) => (
              <button key={key} type="button" aria-pressed={movement === key} onClick={() => choose('motion', key)} className={choice(movement === key) + ' px-3 py-2.5 text-left'}>
                <span className="flex items-center gap-2">{label}{movement === key && <Check size={16} className="ml-auto text-blossom-400" />}</span>
                <span className="mt-0.5 block text-xs font-normal text-zinc-400">{note}</span>
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}
    </Section>
  )
}

export default function SettingsPage() {
  const { user, me, isFamily, switchProfile, authReady, signIn, signOut, authError, settings, updateSettings, clearWatchHistory } = useAuth()
  const [editingMe, setEditingMe] = useState(false)
  const [online, setOnline] = useState(null) // null = connecting, -1 = unavailable
  const [confirmClear, setConfirmClear] = useState(false)
  const [cleared, setCleared] = useState(false)
  const up = useServerStatus()
  const [status, setStatus] = useState('') // '' | 'device' | 'synced' | 'failed'

  useEffect(() => { document.title = 'Settings — ThyAnime' }, [])
  useEffect(() => {
    const db = getDb()
    if (!db) return
    return watchOnlineCount(db, setOnline, () => setOnline(-1))
  }, [])
  useEffect(() => {
    if (!status) return
    const t = setTimeout(() => setStatus(''), 2500)
    return () => clearTimeout(t)
  }, [status])

  const save = async (patch) => {
    const r = await updateSettings(patch)
    setStatus(r === null ? 'device' : r ? 'synced' : 'failed')
  }

  const options = [{ key: '', name: 'Automatic', note: 'Use the first server that works for each anime.' }, ...SERVERS.map((s) => ({ key: s.key, name: s.name, note: s.own ? 'Your own Yozora server' : 'Third-party player', down: up[s.key] === false }))]

  return (
    <div className="mx-auto max-w-3xl px-4 pb-10 pt-6 sm:px-6 modern:max-w-6xl modern:px-[var(--gutter)] modern:sm:pt-10">
      <div className="mb-6 flex items-end justify-between gap-3">
        <h1 className="text-3xl font-extrabold modern:text-4xl"><span className="text-grad">Settings</span></h1>
        <span role="status" className={'flex items-center gap-1.5 text-sm transition-opacity ' + (status ? 'opacity-100' : 'opacity-0') + (status === 'failed' ? ' text-amber-300' : ' text-emerald-300')}>
          <Check size={15} />
          {status === 'synced' ? 'Saved to your account' : status === 'failed' ? 'Saved here, but account sync failed' : status ? 'Saved on this device' : ''}
        </span>
      </div>

      <div className="space-y-5 modern:space-y-0">
        <Appearance onSave={() => setStatus('device')} />

        <Section icon={User} title="Account" hint={user ? (isFamily ? 'You’re signed in to a family account. Each profile has its own history and settings.' : 'Your settings and history are saved to this account.') : 'Sign in to keep your settings on every device, or make a family account with up to 5 profiles.'}>
          {!authReady ? (
            <div className="shimmer h-12 rounded-xl" />
          ) : user && me ? (
            <div className="flex flex-wrap items-center gap-4">
              <Avatar avatar={me.avatar} photo={me.photo} name={me.name} size={48} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{me.name}</p>
                <p className="truncate text-sm text-zinc-400">{me.sub}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => setEditingMe(true)} className="glass flex items-center gap-2 rounded-lg px-4 py-2 text-sm transition hover:bg-white/15"><Pencil size={15} /> {me.kind === 'google' ? 'Edit name' : 'Edit profile'}</button>
                {isFamily ? <button onClick={() => switchProfile()} className="glass flex items-center gap-2 rounded-lg px-4 py-2 text-sm transition hover:bg-white/15"><UserRound size={15} /> Switch profile</button> : null}
                <button onClick={signOut} className="glass flex items-center gap-2 rounded-lg px-4 py-2 text-sm transition hover:bg-white/15"><LogOut size={15} /> Sign out</button>
              </div>
              {editingMe ? <ProfileEditor mode="edit" self onClose={() => setEditingMe(false)} /> : null}
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <button onClick={signIn} className="flex items-center gap-3 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-zinc-800 transition hover:scale-[1.03]">
                  <GoogleG /> Continue with Google
                </button>
                <Link href="/login/" className="glass flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium transition hover:bg-white/15"><Users size={15} /> Family sign in</Link>
                <Link href="/signup/" className="text-sm text-zinc-400 underline-offset-2 transition hover:text-blossom-400 hover:underline">Create account</Link>
              </div>
              {authError ? <p className="mt-3 text-sm text-amber-300/90">{authError}</p> : null}
            </div>
          )}
        </Section>

        <Section icon={Server} title="Default server" hint="The player starts on this server. If it can’t play a title, the next working one is used instead.">
          <div className="grid gap-2 sm:grid-cols-2">
            {options.map((o) => {
              const on = settings.server === o.key
              return (
                <button key={o.key || 'auto'} onClick={() => { if (!o.down) save({ server: o.key }) }} aria-disabled={o.down} aria-pressed={on}
                  title={o.down ? o.name + ' is down right now' : undefined}
                  className={'flex items-start gap-3 rounded-xl p-4 text-left transition ' + (o.down ? 'cursor-not-allowed bg-red-500/10 ring-1 ring-red-500/60' : on ? 'bg-blossom-500/20 ring-1 ring-blossom-500/70' : 'glass hover:bg-white/10')}>
                  <span className={'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ' + (on ? 'border-blossom-400 bg-blossom-500 text-on-accent' : 'border-zinc-600')}>
                    {on ? <Check size={12} strokeWidth={4} /> : null}
                  </span>
                  <span className="min-w-0">
                    <span className={'flex items-center gap-1.5 font-semibold ' + (o.down ? 'text-red-300' : '')}>{o.down ? <AlertTriangle size={14} /> : null}{o.name}{o.down ? ' · server down' : ''}</span>
                    <span className={'block text-xs ' + (o.down ? 'text-red-300/80' : 'text-zinc-400')}>{o.down ? 'Not responding. Check back soon.' : o.note}</span>
                  </span>
                </button>
              )
            })}
          </div>
          <p className="mt-3 text-xs text-zinc-500">Switching servers from the player only lasts for that viewing session. This setting is your permanent default.</p>
        </Section>

        <Section icon={Database} title="Data source" hint="Where anime info (posters, details, episode lists) comes from. Automatic uses them in order and is recommended.">
          <div className="grid gap-2 sm:grid-cols-2">
            {SOURCES.map((o) => {
              const off = o.needsSetup && !yume.enabled
              const on = settings.source === o.key
              return (
                <button key={o.key} onClick={() => save({ source: o.key })} disabled={off} aria-pressed={on}
                  className={'flex items-start gap-3 rounded-xl p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ' + (on ? 'bg-blossom-500/20 ring-1 ring-blossom-500/70' : 'glass hover:bg-white/10')}>
                  <span className={'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ' + (on ? 'border-blossom-400 bg-blossom-500 text-on-accent' : 'border-zinc-600')}>
                    {on ? <Check size={12} strokeWidth={4} /> : null}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{o.name}{o.key === 'auto' ? ' · default' : ''}{off ? ' · not set up' : ''}</span>
                    <span className="block text-xs text-zinc-400">{o.note}</span>
                  </span>
                </button>
              )
            })}
          </div>
          <p className="mt-3 text-xs text-zinc-500">If your chosen source is down, the others are tried automatically so the site never goes blank. Applies the next time a page loads.</p>
        </Section>

        <Section icon={Languages} title="Default audio" hint="Used when you press Watch from a poster or the Hero banner.">
          <div className="relative inline-flex rounded-lg border border-white/[.07] bg-white/[.03] p-0.5">
            {[['sub', 'Subbed'], ['dub', 'Dubbed']].map(([k, label]) => (
              <button key={k} onClick={() => save({ lang: k })} aria-pressed={settings.lang === k} className={'relative rounded-lg px-6 py-2 text-sm font-semibold transition ' + (settings.lang === k ? 'text-on-accent' : 'text-zinc-400')}>
                {settings.lang === k ? <motion.span layoutId="setlang" className="absolute inset-0 rounded-md bg-blossom-500" transition={{ type: 'spring', stiffness: 420, damping: 34 }} /> : null}
                <span className="relative">{label}</span>
              </button>
            ))}
          </div>
        </Section>

        <Section icon={History} title="Watch history" hint={user ? 'Your “Continue watching” list is saved to your account and follows you to any device.' : 'Your “Continue watching” list is saved on this device only. Sign in to keep it on your account.'}>
          {cleared ? (
            <p className="text-sm text-emerald-300">History cleared.</p>
          ) : confirmClear ? (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="text-zinc-300">{user ? 'Delete your history from this device and your account?' : 'Delete your history from this device?'}</span>
              <button onClick={async () => { await clearWatchHistory(); setConfirmClear(false); setCleared(true); setTimeout(() => setCleared(false), 2500) }} className="rounded-lg bg-blossom-500 px-4 py-2 font-semibold text-on-accent transition hover:scale-105">Delete</button>
              <button onClick={() => setConfirmClear(false)} className="glass rounded-lg px-4 py-2 transition hover:bg-white/15">Cancel</button>
            </div>
          ) : (
            <button onClick={() => setConfirmClear(true)} className="glass rounded-lg px-4 py-2 text-sm transition hover:bg-white/15">Clear watch history</button>
          )}
        </Section>

        <Section icon={Users} title="Live visitors" hint="People on ThyAnime right now, including you. Updates instantly as people come and go.">
          <div className="flex items-center gap-4">
            <span className="relative flex h-3 w-3">
              <span className={'absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ' + (online > 0 ? 'bg-emerald-400' : 'bg-zinc-500')} />
              <span className={'relative inline-flex h-3 w-3 rounded-full ' + (online > 0 ? 'bg-emerald-400' : 'bg-zinc-500')} />
            </span>
            <span className="text-4xl font-extrabold tabular-nums">{online === null ? '…' : online < 0 ? '—' : online.toLocaleString()}</span>
            <span className="text-sm text-zinc-400">{online === null ? 'connecting…' : online < 0 ? 'counter unavailable right now' : online === 1 ? 'person online' : 'people online'}</span>
          </div>
        </Section>
      </div>
    </div>
  )
}
