import type { Category, Measurements } from '@/fitting/types.ts'
import { request } from './client.ts'
import type * as T from './types.ts'

export interface ProductQuery { category?: Category | null; q?: string; fit3d?: boolean; recommended?: boolean; sort?: T.SortBy; size?: number }

export const api = {
  products(query: ProductQuery = {}, signal?: AbortSignal) {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '' && v !== false) p.set(k, String(v))
    return request<T.Page<T.ProductSummary>>('GET', `/api/products?${p}`, undefined, signal)
  },
  product: (id: number, signal?: AbortSignal) => request<T.ProductDetail>('GET', `/api/products/${id}`, undefined, signal),
  fitReviews: (id: number, signal?: AbortSignal) => request<T.FitReviewSummary>('GET', `/api/products/${id}/fit-reviews`, undefined, signal),

  me: () => request<T.Me>('GET', '/api/auth/me'),
  signup: (email: string, password: string) => request<T.Me>('POST', '/api/auth/signup', { email, password }),
  login: (email: string, password: string) => request<T.Me>('POST', '/api/auth/login', { email, password }),
  logout: () => request<void>('POST', '/api/auth/logout'),
  withdraw: (password: string) => request<void>('POST', '/api/auth/withdraw', { password }),

  avatar: () => request<T.Avatar | undefined>('GET', '/api/avatars/me'),
  createAvatar: (measurements: Measurements, preferredFit: T.PreferredFit) => request<T.Avatar>('POST', '/api/avatars', { measurements, preferredFit, consent: true }),
  updateAvatar: (measurements: Measurements, preferredFit: T.PreferredFit) => request<T.Avatar>('PUT', '/api/avatars/me', { measurements, preferredFit }),
  deleteAvatar: () => request<void>('DELETE', '/api/avatars/me'),

  recommend: (productId: number, measurements: Measurements, preferredFit: T.PreferredFit, signal?: AbortSignal) =>
    request<T.Recommendation>('POST', '/api/fit/recommend', { productId, measurements, preferredFit }, signal),
  compare: (items: { productId: number; size: T.Size }[], measurements: Measurements, preferredFit: T.PreferredFit, signal?: AbortSignal) =>
    request<T.Comparison>('POST', '/api/fit/compare', { items, measurements, preferredFit }, signal),

  wishlist: () => request<T.ProductSummary[]>('GET', '/api/wishlist'),
  addWish: (productId: number) => request<T.ProductSummary[]>('POST', '/api/wishlist', { productId }),
  removeWish: (productId: number) => request<T.ProductSummary[]>('DELETE', `/api/wishlist/${productId}`),

  cart: () => request<T.Cart>('GET', '/api/cart'),
  addToCart: (variantId: number, quantity = 1) => request<T.Cart>('POST', '/api/cart/items', { variantId, quantity }),
  setQuantity: (id: number, quantity: number) => request<T.Cart>('PATCH', `/api/cart/items/${id}`, { quantity }),
  removeCartItem: (id: number) => request<T.Cart>('DELETE', `/api/cart/items/${id}`),

  wardrobe: () => request<T.WardrobeItem[]>('GET', '/api/wardrobe/items'),
  addOwned: (variantId: number) => request<T.WardrobeItem[]>('POST', '/api/wardrobe/items', { variantId }),
  removeOwned: (id: number) => request<T.WardrobeItem[]>('DELETE', `/api/wardrobe/items/${id}`),
  review: (id: number, feedback: T.Feedback) => request<T.WardrobeItem[]>('PUT', `/api/wardrobe/items/${id}/review`, { feedback }),
  outfits: () => request<T.Outfit[]>('GET', '/api/outfits'),
  saveOutfit: (name: string, topVariantId: number, bottomVariantId: number) => request<T.Outfit[]>('POST', '/api/outfits', { name, topVariantId, bottomVariantId }),
  deleteOutfit: (id: number) => request<T.Outfit[]>('DELETE', `/api/outfits/${id}`),
}
