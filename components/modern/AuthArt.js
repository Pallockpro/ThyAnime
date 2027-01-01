'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { animeHref, api } from '../../lib/api'
import { art } from '../../lib/tint'

/** This week's covers as spines next to the sign-in form. Point at one to pull it out. */
export default function AuthArt() {
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(2)
  useEffect(() => {
    if (!matchMedia('(min-width: 1024px)').matches) return
    const ac = new AbortController()
    api.home(ac.signal).then((d) => setItems((d.rails.trending || []).filter((a) => a.cover).slice(0, 7))).catch(() => {})
    return () => ac.abort()
  }, [])
  return (
    <div className="auth-art">
      {items.map((a, i) => {
        const look = art(a.color, 'on-media' + (i === open ? ' is-open' : ''))
        return (
          <Link key={a.id || a.malId} href={animeHref(a)} tabIndex={-1} {...look} style={{ ...look.style, '--i': i }} onPointerEnter={() => setOpen(i)}>
            <img src={a.cover} alt="" referrerPolicy="no-referrer" />
            <span className="line-clamp-2">{a.title}</span>
          </Link>
        )
      })}
    </div>
  )
}
