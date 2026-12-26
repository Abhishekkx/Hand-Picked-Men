// What this shop sells. The admin's men's settings use the same words (For-Pretty-Women-Admin/src/data/shop.ts).
export type Category = 'Shirts' | 'T-shirts' | 'Hoodies and knits' | 'Jackets' | 'Jeans' | 'Trousers' | 'Ethnic wear' | 'Shoes' | 'Extras'
export type Occasion = 'College' | 'Office' | 'Date night' | 'Weekend' | 'Travel' | 'Festivals' | 'Wedding season'
export type Ground = 'bottle' | 'slate' | 'camel' | 'stone'

export const CATEGORIES: Category[] = ['Jackets', 'Shirts', 'T-shirts', 'Hoodies and knits', 'Jeans', 'Trousers', 'Ethnic wear', 'Shoes', 'Extras']
export const OCCASIONS: Occasion[] = ['Weekend', 'Date night', 'Office', 'College', 'Travel', 'Festivals', 'Wedding season']
/** Every kind of clothing is sold off its own bolt of cloth. */
export const CLOTH: Record<Category, { tile: string; pale?: boolean }> = {
  Jackets: { tile: 'wool' }, Shirts: { tile: 'oxford', pale: true }, 'T-shirts': { tile: 'jersey' }, 'Hoodies and knits': { tile: 'flannel' }, Jeans: { tile: 'denim' },
  Trousers: { tile: 'cord' }, 'Ethnic wear': { tile: 'jacquard' }, Shoes: { tile: 'suede', pale: true }, Extras: { tile: 'linen', pale: true },
}
export const FIRST_CODE = 3001
export const WOMEN = (import.meta.env.VITE_WOMEN_SITE_URL as string | undefined) || 'https://for-pretty-women.web.app'
