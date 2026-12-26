import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { api } from '@/api/index.ts'
import { errorMessage } from '@/api/client.ts'
import { useSession } from '@/store/session.ts'
import { toast } from '@/store/toast.ts'
import { Icon } from './Icon.tsx'

export function WishButton({ product, className = '', boxed }: { product: { id: number }; className?: string; boxed?: boolean }) {
  const { status, wishlist, setWishlist } = useSession()
  const nav = useNavigate(), loc = useLocation()
  const [busy, setBusy] = useState(false)
  const on = wishlist.some((w) => w.id === product.id)
  const toggle = async () => {
    if (status !== 'user') {
      toast('관심 상품은 로그인 후 저장할 수 있습니다.')
      nav('/login', { state: { from: loc.pathname + loc.search } })
      return
    }
    setBusy(true)
    try { setWishlist(on ? await api.removeWish(product.id) : await api.addWish(product.id)) } catch (e) { toast(errorMessage(e), { tone: 'error' }) } finally { setBusy(false) }
  }
  return (
    <button type="button" onClick={toggle} disabled={busy} aria-pressed={on} aria-label={on ? '관심 상품에서 빼기' : '관심 상품에 저장'}
      className={`grid place-items-center transition-colors ${boxed ? 'size-14 shrink-0 border border-line bg-white hover:border-ink' : 'size-10'} ${className}`}>
      <Icon name="heart" fill={on} />
    </button>
  )
}
