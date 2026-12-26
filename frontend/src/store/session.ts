import { create } from 'zustand'
import { api } from '@/api/index.ts'
import { setSessionExpiredHandler } from '@/api/client.ts'
import type { Cart, Me, ProductSummary } from '@/api/types.ts'
import { useBody } from './body.ts'
import { toast } from './toast.ts'

interface SessionState {
  status: 'loading' | 'guest' | 'user'
  email: string | null
  createdAt: string | null
  cart: Cart | null
  wishlist: ProductSummary[]
  init: () => Promise<void>
  enter: (me: Me) => Promise<void>
  logout: () => Promise<void>
  leave: () => void
  setCart: (c: Cart) => void
  setWishlist: (w: ProductSummary[]) => void
}

export const useSession = create<SessionState>((set, get) => ({
  status: 'loading',
  email: null,
  createdAt: null,
  cart: null,
  wishlist: [],
  async init() {
    try {
      const me = await api.me()
      if (me.authenticated) await get().enter(me)
      else set({ status: 'guest' })
    } catch { set({ status: 'guest' }) }
  },
  async enter(me) {
    const [, cart, wishlist] = await Promise.all([
      useBody.getState().loadAccount(),
      api.cart().catch(() => null),
      api.wishlist().catch(() => []),
    ])
    set({ status: 'user', email: me.email, createdAt: me.createdAt, cart, wishlist })
  },
  async logout() {
    await api.logout()
    get().leave()
  },
  leave() {
    // 공용 PC에서 치수가 남지 않도록 화면 상태도 함께 지운다
    useBody.getState().clearLocal()
    set({ status: 'guest', email: null, createdAt: null, cart: null, wishlist: [] })
  },
  setCart: (cart) => set({ cart }),
  setWishlist: (wishlist) => set({ wishlist }),
}))

setSessionExpiredHandler(() => {
  if (useSession.getState().status !== 'user') return
  useSession.getState().leave()
  toast('로그인이 만료되었습니다. 다시 로그인해 주세요.', { tone: 'error' })
})
