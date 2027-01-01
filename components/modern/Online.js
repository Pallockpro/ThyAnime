'use client'
import { useEffect, useState } from 'react'
import { getDb } from '../../lib/firebase'
import { watchOnlineCount } from '../../lib/presence'

/** How many people are on the site right now. Wide screens only, so phones don't hold the extra listener open. */
export default function Online() {
  const [n, setN] = useState(0)
  useEffect(() => {
    const db = matchMedia('(min-width: 1280px)').matches && getDb()
    if (!db) return
    return watchOnlineCount(db, setN, () => setN(0))
  }, [])
  if (n < 2) return null
  return <span className="online" title="People on ThyAnime right now"><span className="live-dot" /><b key={n}>{n.toLocaleString()}</b> online</span>
}
