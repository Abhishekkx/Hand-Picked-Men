import { useSyncExternalStore } from 'react'

const KEY = 'hp-men-saved'
const read = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v : [] } catch { return [] } }
let list = read()
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
addEventListener('storage', (e) => { if (e.key === KEY) { list = read(); emit() } })

export function toggleSaved(code: string) {
  list = list.includes(code) ? list.filter((c) => c !== code) : [code, ...list]
  try { localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* private mode: keep it for this visit */ }
  emit()
}
export const useSaved = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => list)
