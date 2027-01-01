'use client'
import { useSyncExternalStore } from 'react'
import { APPEARANCE_EVENT, getAppearance } from './theme'

// Live: switching the layout or motion on the settings page reaches the header without a reload.
const subscribe = (fn) => { window.addEventListener(APPEARANCE_EVENT, fn); return () => window.removeEventListener(APPEARANCE_EVENT, fn) }

export const useModern = () => useSyncExternalStore(subscribe, () => getAppearance().ui === 'modern', () => true)
export const useCalm = () => useSyncExternalStore(subscribe, () => getAppearance().motion === 'calm', () => false)
