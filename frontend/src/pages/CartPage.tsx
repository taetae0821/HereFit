import { useState } from 'react'
import { Link } from 'react-router'
import { errorMessage } from '@/api/client.ts'
import { api } from '@/api/index.ts'
import type { Cart } from '@/api/types.ts'
import { useLoad } from '@/api/useLoad.ts'
import { RequireLogin } from '@/components/RequireLogin.tsx'
import { ButtonLink, Empty, ErrorBox } from '@/components/ui.tsx'
import { Icon } from '@/components/Icon.tsx'
import { won } from '@/labels.ts'
import { useSession } from '@/store/session.ts'
import { toast } from '@/store/toast.ts'

export function CartPage() {
  return <RequireLogin title="장바구니" reason="로그인하면 담아 둔 옷을 볼 수 있습니다."><CartView /></RequireLogin>
}
function CartView() {
  const { cart, setCart } = useSession()
  const load = useLoad(async () => { const c = await api.cart(); setCart(c); return c }, [])
  const [busy, setBusy] = useState<number | null>(null)
  const run = async (id: number, f: () => Promise<Cart>) => {
    setBusy(id)
    try { setCart(await f()) } catch (e) { toast(errorMessage(e), { tone: 'error' }) } finally { setBusy(null) }
  }
  return (
    <div className="shell pt-10 md:pt-14">
      <h1 className="mb-8 text-[clamp(30px,3.6vw,52px)] font-bold tracking-tight">장바구니</h1>
      {load.error ? <ErrorBox message={load.error} onRetry={load.retry} /> : !cart ? <p role="status" className="text-sub">불러오고 있습니다</p> : cart.items.length === 0
        ? <Empty title="담은 옷이 없습니다"><Link to="/products" className="underline underline-offset-4">상품 둘러보기</Link></Empty>
        : (
          <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[1fr_360px]">
            <ul className="border-t border-line">
              {cart.items.map(({ id, quantity, variant: v }) => (
                <li key={id} className="flex gap-4 border-b border-line py-5 sm:gap-6">
                  <Link to={`/products/${v.productId}`} className="w-24 shrink-0 sm:w-28"><img src={v.imageUrl} alt="" className="aspect-4/5 w-full object-cover" /></Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p className="text-sm text-sub">{v.brand}</p>
                    <Link to={`/products/${v.productId}`} className="font-semibold hover:underline">{v.name}</Link>
                    <p className="mt-1 text-[15px] text-sub">{v.color} / {v.size}{v.stock < quantity && <span className="ml-2 text-tight">재고 {v.stock}개</span>}</p>
                    <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-4">
                      <div className="flex items-center border border-line bg-white" role="group" aria-label={`${v.name} 수량`}>
                        <button type="button" aria-label="수량 줄이기" className="grid size-10 place-items-center disabled:text-line" disabled={busy === id || quantity <= 1} onClick={() => void run(id, () => api.setQuantity(id, quantity - 1))}><Icon name="minus" size={16} /></button>
                        <span className="w-8 text-center tabular-nums">{quantity}</span>
                        <button type="button" aria-label="수량 늘리기" className="grid size-10 place-items-center disabled:text-line" disabled={busy === id || quantity >= Math.min(10, v.stock)} onClick={() => void run(id, () => api.setQuantity(id, quantity + 1))}><Icon name="plus" size={16} /></button>
                      </div>
                      <Link to={`/fitting/${v.productId}?size=${v.size}`} className="text-sm text-accent hover:underline">입어보기</Link>
                      <button type="button" disabled={busy === id} onClick={() => void run(id, () => api.removeCartItem(id))} className="text-sm text-sub underline underline-offset-4">삭제</button>
                      <span className="ml-auto font-semibold tabular-nums">{won(v.price * quantity)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <aside className="self-start border border-line bg-white p-6 lg:sticky lg:top-24">
              <p className="flex justify-between"><span>상품 {cart.totalQuantity}개</span><span className="text-xl font-bold tabular-nums">{won(cart.totalPrice)}</span></p>
              <p className="mt-4 border-t border-line pt-4 text-sm text-sub">데모 상품이라 주문과 결제는 제공하지 않습니다.</p>
              <ButtonLink to="/products" look="line" className="mt-5 w-full">쇼핑 계속하기</ButtonLink>
            </aside>
          </div>
        )}
    </div>
  )
}
