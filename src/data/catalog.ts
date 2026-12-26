import { useSyncExternalStore } from 'react'
import type { Category, Ground, Occasion } from './shop'

export interface Product {
  /** The number shown in the video. Also the page address: /p/3001 */
  code: string
  name: string
  note: string
  /** Rupees */
  price: number
  category: Category
  occasions: Occasion[]
  store: string
  /** Affiliate link. null until one is added. */
  link: string | null
  image: string
  thumb: string
  /** Extra photos, shown on the product page after the main one. */
  more?: string[]
  /** photo: a full picture that fills the swatch. Otherwise a cutout that lies on it. */
  fit?: 'cutout' | 'photo'
  ground: Ground
}

const project = import.meta.env.VITE_FIREBASE_PROJECT_ID
const host = import.meta.env.VITE_FIRESTORE_HOST || 'https://firestore.googleapis.com'

/**
 * The one place the site gets its pieces from: the single document the admin publishes for the men's shop,
 * read over plain HTTP so visitors never download the Firebase library.
 * Until the admin has published a first men's piece there is no document, and the shop is simply empty.
 */
export async function loadCatalog(): Promise<Product[]> {
  if (!project) return []
  const res = await fetch(`${host}/v1/projects/${project}/databases/(default)/documents/site/catalog-men`, { cache: 'no-cache' })
  if (res.status === 404 || res.status === 403) return []
  if (!res.ok) throw new Error(`Catalogue: ${res.status}`)
  const items: Record<string, { stringValue?: string }> = (await res.json()).fields?.items?.mapValue?.fields ?? {}
  return Object.values(items)
    .flatMap((v) => { try { return [JSON.parse(v.stringValue ?? '') as Product & { order: number }] } catch { return [] } })
    .map((p) => ({ ...p, occasions: p.occasions ?? [], link: p.link?.startsWith('https://') ? p.link : null }))
    .sort((a, b) => b.order - a.order || Number(b.code) - Number(a.code))
}

type State = { status: 'loading' | 'ready' | 'error'; products: Product[] }
let state: State = { status: 'loading', products: [] }
const subs = new Set<() => void>()
const put = (s: State) => { state = s; subs.forEach((f) => f()) }
export function startCatalog() {
  put({ status: 'loading', products: [] })
  return loadCatalog().then((products) => put({ status: 'ready', products }), () => put({ status: 'error', products: [] }))
}
export const useCatalog = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state)
export const rupees = (n: number) => '₹' + n.toLocaleString('en-IN')
