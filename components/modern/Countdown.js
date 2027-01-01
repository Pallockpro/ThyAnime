'use client'
import { useNow } from '../../lib/useNow'

const two = (n) => String(n).padStart(2, '0')

/** Ticking time left until `at` (unix seconds): days, hours, minutes and seconds, each in a fixed-width slot. */
export default function Countdown({ at, className = '' }) {
  const now = useNow(1000)
  const left = Math.max(0, Math.floor(at - now / 1000))
  const d = Math.floor(left / 86400), h = Math.floor((left % 86400) / 3600), m = Math.floor((left % 3600) / 60)
  const parts = [d ? [d, 'd'] : null, d || h ? [two(h), 'h'] : null, [two(m), 'm'], [two(left % 60), 's']].filter(Boolean)
  return (
    <span className={'countdown ' + className} role="timer" aria-label={(d ? d + ' days ' : '') + h + ' hours ' + m + ' minutes'}>
      {parts.map(([n, unit]) => <span key={unit} aria-hidden="true"><b key={n}>{n}</b>{unit}</span>)}
    </span>
  )
}
