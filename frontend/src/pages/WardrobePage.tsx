import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { errorMessage } from '@/api/client.ts'
import { api } from '@/api/index.ts'
import type { Feedback, Outfit, VariantView, WardrobeItem } from '@/api/types.ts'
import { useLoad } from '@/api/useLoad.ts'
import { ProductGrid } from '@/components/ProductCard.tsx'
import { RequireLogin } from '@/components/RequireLogin.tsx'
import { Button, ButtonLink, Empty, ErrorBox, field } from '@/components/ui.tsx'
import { VariantPicker } from '@/components/VariantPicker.tsx'
import { neutralBottom } from '@/fitting/defaults.ts'
import type { GarmentLook } from '@/fitting/meshes.tsx'
import { wornImage } from '@/labels.ts'
import { DEFAULT_BODY, useBody } from '@/store/body.ts'
import { useSession } from '@/store/session.ts'
import { toast } from '@/store/toast.ts'
import { FittingViewer } from '@/viewer/FittingViewer.tsx'

export default function WardrobePage() {
  return <RequireLogin title="나의 옷장" reason="로그인하면 가진 옷과 관심 상품을 모아 두고 코디를 저장할 수 있습니다."><Wardrobe /></RequireLogin>
}
const look = (v: VariantView): GarmentLook => ({ category: v.category, spec: v.measurement, color: v.hex })
const isBottom = (v: VariantView) => v.category === 'PANTS'
const FEEDBACK: [Feedback, string][] = [['SMALL', '작아요'], ['TRUE_TO_SIZE', '잘 맞아요'], ['LARGE', '커요']]

function Wardrobe() {
  const { measurements } = useBody()
  const wishlist = useSession((s) => s.wishlist)
  const m = measurements ?? DEFAULT_BODY
  const first = useLoad(() => Promise.all([api.wardrobe(), api.outfits()]), [])
  const [items, setItems] = useState<WardrobeItem[]>([])
  const [outfits, setOutfits] = useState<Outfit[]>([])
  useEffect(() => { if (first.data) { setItems(first.data[0]); setOutfits(first.data[1]) } }, [first.data])
  const [top, setTop] = useState<VariantView | null>(null)
  const [bottom, setBottom] = useState<VariantView | null>(null)
  const [name, setName] = useState('')
  const [picker, setPicker] = useState<'own' | 'top' | 'bottom' | null>(null)
  const [busy, setBusy] = useState(false)
  const stage = useRef<HTMLDivElement>(null)

  const wear = (v: VariantView) => (isBottom(v) ? setBottom(v) : setTop(v))
  const attempt = async (f: () => Promise<void>, ok?: string) => {
    setBusy(true)
    try { await f(); if (ok) toast(ok) } catch (e) { toast(errorMessage(e), { tone: 'error' }) } finally { setBusy(false) }
  }
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!top || !bottom) return
    void attempt(async () => { setOutfits(await api.saveOutfit(name.trim(), top.variantId, bottom.variantId)); setName('') }, '코디를 저장했습니다.')
  }
  const load = (o: Outfit) => {
    setTop(o.top); setBottom(o.bottom)
    stage.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  if (first.error) return <div className="shell py-16"><ErrorBox message={first.error} onRetry={first.retry} /></div>
  if (!first.data) return <div className="shell py-24 text-sub" role="status">옷장을 열고 있습니다</div>
  return (
    <>
      <div ref={stage} className="scroll-mt-16 lg:grid lg:grid-cols-[3fr_2fr]">
        <FittingViewer figures={[{ id: 'me', measurements: m, top: top && look(top), bottom: bottom ? look(bottom) : top ? neutralBottom(m) : null }]} fallbackImage={top ? wornImage(top.imageUrl) : undefined} className="h-[62dvh] min-h-[400px] w-full lg:h-[calc(100dvh-65px)] lg:max-h-[860px]" />
        <div className="px-4 py-8 sm:px-8 lg:px-[clamp(24px,3vw,56px)] lg:pt-12">
          <h1 className="text-[32px] leading-tight font-bold tracking-tight">나의 옷장</h1>
          <p className="mt-2 text-sub">상의와 하의를 골라 함께 입혀 보고 코디로 저장하세요.</p>
          <div className="mt-7 grid grid-cols-2 gap-3">
            <Slot label="상의" v={top} onPick={() => setPicker('top')} onClear={() => setTop(null)} />
            <Slot label="하의" v={bottom} onPick={() => setPicker('bottom')} onClear={() => setBottom(null)} />
          </div>
          {top && !bottom && <p className="mt-3 text-sm text-sub">하의를 고르기 전에는 참고용 기본 하의를 입힙니다.</p>}
          <form onSubmit={save} className="mt-6">
            <label htmlFor="outfit" className="mb-2 block font-semibold">코디 이름</label>
            <div className="flex gap-2">
              <input id="outfit" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required placeholder="예: 주말 산책" className={`${field} min-w-0 flex-1`} />
              <Button type="submit" busy={busy} disabled={!top || !bottom || !name.trim()}>저장</Button>
            </div>
            {(!top || !bottom) && <p className="mt-2 text-sm text-sub">상의와 하의를 모두 고르면 저장할 수 있습니다.</p>}
          </form>
          {!measurements && <p className="mt-6 border-t border-line pt-5 text-[15px]">기본 마네킹이 입고 있습니다. <Link to="/avatar" state={{ from: '/wardrobe' }} className="font-semibold text-accent underline underline-offset-4">내 치수 입력</Link></p>}
        </div>
      </div>

      <section className="shell pt-16">
        <h2 className="mb-6 text-2xl font-bold tracking-tight">저장한 코디</h2>
        {outfits.length === 0 ? <Empty title="아직 저장한 코디가 없습니다">위에서 상의와 하의를 골라 첫 코디를 저장해 보세요.</Empty> : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {outfits.map((o) => (
              <li key={o.id} className="border border-line bg-white">
                <button type="button" onClick={() => load(o)} className="block w-full text-left" aria-label={`${o.name} 코디 입혀 보기`}>
                  <span className="grid grid-cols-2"><img src={o.top.imageUrl} alt="" className="aspect-4/5 w-full object-cover" /><img src={o.bottom.imageUrl} alt="" className="aspect-4/5 w-full object-cover" /></span>
                  <span className="block px-4 pt-4 font-semibold">{o.name}</span>
                  <span className="mt-1 block px-4 text-sm text-sub">{o.top.name} {o.top.size}, {o.bottom.name} {o.bottom.size}</span>
                </button>
                <div className="flex gap-4 px-4 pt-3 pb-4 text-sm">
                  <button type="button" onClick={() => load(o)} className="font-semibold text-accent hover:underline">입혀 보기</button>
                  <button type="button" disabled={busy} onClick={() => void attempt(async () => setOutfits(await api.deleteOutfit(o.id)), '코디를 삭제했습니다.')} className="text-sub underline underline-offset-4">삭제</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="shell pt-16">
        <div className="mb-6 flex items-end justify-between gap-4"><h2 className="text-2xl font-bold tracking-tight">가진 옷</h2><Button look="line" className="h-10" onClick={() => setPicker('own')}>옷 등록</Button></div>
        {items.length === 0 ? <Empty title="등록한 옷이 없습니다">이미 구매한 옷을 등록하면 새 옷과 함께 입혀 볼 수 있습니다.</Empty> : (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:gap-x-6 xl:grid-cols-4">
            {items.map(({ id, variant: v, feedback }) => (
              <li key={id}>
                <Link to={`/products/${v.productId}`}><img src={v.imageUrl} alt={`${v.name} ${v.color}`} className="aspect-4/5 w-full object-cover" /></Link>
                <p className="mt-3 font-medium">{v.name}</p>
                <p className="text-sm text-sub">{v.color} / {v.size}</p>
                <fieldset className="mt-3" disabled={busy}>
                  <legend className="mb-1.5 text-sm">입어 보니 어땠나요?</legend>
                  <div className="grid grid-cols-3 border border-line bg-white text-[13px]">
                    {FEEDBACK.map(([k, l]) => <button key={k} type="button" aria-pressed={feedback === k} onClick={() => void attempt(async () => setItems(await api.review(id, k)), '핏 후기를 저장했습니다.')} className={`h-9 border-l border-line first:border-l-0 ${feedback === k ? 'bg-ink text-paper' : 'hover:bg-paper'}`}>{l}</button>)}
                  </div>
                </fieldset>
                <div className="mt-3 flex gap-4 text-sm">
                  <button type="button" onClick={() => { wear(v); stage.current?.scrollIntoView({ behavior: 'smooth' }) }} className="font-semibold text-accent hover:underline">입혀 보기</button>
                  <button type="button" disabled={busy} onClick={() => void attempt(async () => setItems(await api.removeOwned(id)), '옷장에서 뺐습니다.')} className="text-sub underline underline-offset-4">빼기</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="wish" className="shell scroll-mt-20 pt-16">
        <h2 className="mb-6 text-2xl font-bold tracking-tight">관심 상품</h2>
        {wishlist.length === 0 ? <Empty title="관심 상품이 없습니다"><ButtonLink to="/products" look="line" className="mt-3">상품 둘러보기</ButtonLink></Empty> : <ProductGrid items={wishlist} />}
      </section>

      <VariantPicker open={picker !== null} kind={picker === 'top' ? 'top' : picker === 'bottom' ? 'bottom' : 'all'} title={picker === 'own' ? '가진 옷 등록' : picker === 'top' ? '상의 고르기' : '하의 고르기'} action={picker === 'own' ? '옷장에 등록' : '입혀 보기'} onClose={() => setPicker(null)}
        onPick={async (v) => { if (picker === 'own') { setItems(await api.addOwned(v.variantId)); toast('옷장에 등록했습니다.') } else wear(v) }} />
    </>
  )
}

function Slot({ label, v, onPick, onClear }: { label: string; v: VariantView | null; onPick: () => void; onClear: () => void }) {
  return (
    <div className="border border-line bg-white p-3">
      <p className="mb-2 text-sm font-semibold">{label}</p>
      {v ? (
        <>
          <img src={v.imageUrl} alt="" className="aspect-4/5 w-full object-cover" />
          <p className="mt-2 truncate text-[15px]">{v.name}</p><p className="text-sm text-sub">{v.color} / {v.size}</p>
          <div className="mt-2 flex gap-3 text-sm"><button type="button" onClick={onPick} className="underline underline-offset-4">변경</button><button type="button" onClick={onClear} className="text-sub underline underline-offset-4">벗기</button></div>
        </>
      ) : <button type="button" onClick={onPick} className="grid aspect-4/5 w-full place-items-center border border-dashed border-line hover:border-ink">{label} 고르기</button>}
    </div>
  )
}
