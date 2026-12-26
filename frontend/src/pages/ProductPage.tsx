import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { api } from '@/api/index.ts'
import { errorMessage } from '@/api/client.ts'
import type { FitReviewSummary, ProductDetail, Size } from '@/api/types.ts'
import { useLoad } from '@/api/useLoad.ts'
import { ColorPicker, SizePicker } from '@/components/Choice.tsx'
import { SpecTable } from '@/components/FitTables.tsx'
import { Price } from '@/components/Price.tsx'
import { Button, ButtonLink, ErrorBox } from '@/components/ui.tsx'
import { WishButton } from '@/components/WishButton.tsx'
import { CATEGORIES, SIZES, wornImage } from '@/labels.ts'
import { useBody } from '@/store/body.ts'
import { useSession } from '@/store/session.ts'
import { toast } from '@/store/toast.ts'

export function ProductPage() {
  const id = Number(useParams().id)
  const { data, error, retry } = useLoad((s) => api.product(id, s), [id])
  if (error) return <div className="shell py-16"><ErrorBox message={error} onRetry={retry} /><Link to="/products" className="mt-6 inline-block underline underline-offset-4">상품 목록으로</Link></div>
  if (!data || data.id !== id) return <div className="shell grid gap-10 pt-8 md:grid-cols-2" role="status" aria-label="상품을 불러오는 중"><div className="aspect-4/5 animate-pulse bg-line/60" /></div>
  return <Detail key={data.id} p={data} />
}

function Detail({ p }: { p: ProductDetail }) {
  const { measurements, preferredFit } = useBody()
  const { status, setCart } = useSession()
  const nav = useNavigate(), loc = useLocation()
  const [color, setColor] = useState(p.colors[0])
  const [size, setSize] = useState<Size | null>(null)
  const [busy, setBusy] = useState<'cart' | 'own' | null>(null)
  const rec = useLoad((s) => (measurements ? api.recommend(p.id, measurements, preferredFit, s) : Promise.resolve(null)), [p.id, measurements, preferredFit])
  const reviews = useLoad((s) => api.fitReviews(p.id, s), [p.id])
  const variant = p.variants.find((v) => v.size === size && v.colorId === color.id)
  const category = CATEGORIES.find((c) => c.key === p.category)!

  const need = () => {
    if (status === 'user') return false
    toast('로그인 후 사용할 수 있습니다.')
    nav('/login', { state: { from: loc.pathname } })
    return true
  }
  const act = async (kind: 'cart' | 'own') => {
    if (!variant) { toast('사이즈를 먼저 선택해 주세요.', { tone: 'error' }); return }
    if (need()) return
    setBusy(kind)
    try {
      if (kind === 'cart') { setCart(await api.addToCart(variant.id)); toast(`${p.name} ${color.name} ${size}을(를) 담았습니다.`, { link: { to: '/cart', label: '장바구니 보기' } }) }
      else { await api.addOwned(variant.id); toast('보유한 옷으로 등록했습니다.', { link: { to: '/wardrobe', label: '옷장 보기' } }) }
    } catch (e) { toast(errorMessage(e), { tone: 'error' }) } finally { setBusy(null) }
  }
  const go = `/fitting/${p.id}?color=${color.id}${size ? `&size=${size}` : ''}`
  return (
    <div className="shell pt-6 md:pt-8">
      <nav aria-label="현재 위치" className="mb-5 text-sm text-sub"><Link to="/products" className="hover:underline">전체 상품</Link><span className="mx-2">/</span><Link to={`/products?category=${p.category}`} className="hover:underline">{category.label}</Link></nav>
      <div className="grid gap-x-[clamp(28px,5vw,88px)] gap-y-8 md:grid-cols-[1.35fr_1fr]">
        <div className="-mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-2 md:self-start md:overflow-visible md:px-0">
          <img src={color.imageUrl} alt={`${p.name} ${color.name}`} width={960} height={1200} className="aspect-4/5 w-[86%] shrink-0 snap-center bg-[#e9e8e4] object-cover md:w-full" />
          <img src={wornImage(color.imageUrl)} alt={`마네킹이 입은 ${p.name} ${color.name}`} width={960} height={1200} className="aspect-4/5 w-[86%] shrink-0 snap-center bg-[#e9e8e4] object-cover md:w-full" />
        </div>
        <div className="md:sticky md:top-24 md:self-start">
          <p className="text-sub">{p.brand}</p>
          <h1 className="mt-1 text-[clamp(26px,2.6vw,38px)] leading-tight font-bold tracking-tight">{p.name}</h1>
          <Price p={p} />
          <p className="mt-5 max-w-lg text-[15px]">{p.description}</p>
          <div className="mt-8 grid gap-7">
            <ColorPicker colors={p.colors} value={color.id} onChange={(id) => setColor(p.colors.find((c) => c.id === id)!)} />
            <SizePicker variants={p.variants} colorId={color.id} value={size} onChange={setSize} recommended={rec.data?.recommendedSize} />
          </div>
          {rec.data?.recommendedSize && <p className="mt-3 text-[15px] text-accent">내 치수와 {rec.data.preferredFitLabel} 기준으로 {rec.data.recommendedSize} 사이즈를 추천합니다.</p>}
          {p.fit3d && <ButtonLink to={go} look="accent" className="mt-7 h-14 w-full">3D로 입어보기</ButtonLink>}
          <div className="mt-2 flex gap-2">
            <Button className="h-14 flex-1" onClick={() => void act('cart')} busy={busy === 'cart'} disabled={variant?.stock === 0}>{variant?.stock === 0 ? '품절된 옵션입니다' : '장바구니 담기'}</Button>
            <WishButton product={p} boxed />
          </div>
          <button type="button" onClick={() => void act('own')} disabled={busy === 'own'} className="mt-4 text-[15px] underline underline-offset-4">이미 가지고 있어요. 옷장에 등록</button>
        </div>
      </div>
      <section className="mt-20 grid gap-x-16 gap-y-12 lg:grid-cols-2">
        <div><h2 className="mb-5 text-2xl font-bold tracking-tight">상품 실측</h2><SpecTable product={p} selected={size} /></div>
        <div>
          <h2 className="mb-5 text-2xl font-bold tracking-tight">핏 후기</h2>
          {reviews.error ? <ErrorBox message={reviews.error} onRetry={reviews.retry} /> : reviews.data && <Reviews data={reviews.data} />}
        </div>
      </section>
    </div>
  )
}

function Reviews({ data }: { data: FitReviewSummary }) {
  const rows = SIZES.filter((s) => data[s])
  if (!rows.length) return <p className="border-t border-line pt-4 text-sub">아직 후기가 없습니다. 옷장에 등록한 옷에 핏 후기를 남길 수 있습니다.</p>
  return (
    <table className="w-full border-t border-line text-[15px] tabular-nums">
      <thead><tr className="border-b border-line text-sm text-sub">{['사이즈', '작았어요', '잘 맞아요', '컸어요'].map((h, i) => <th key={h} scope="col" className={`py-3 font-normal ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((s) => <tr key={s} className="border-b border-line"><th scope="row" className="py-3 text-left">{s}</th>{(['SMALL', 'TRUE_TO_SIZE', 'LARGE'] as const).map((f) => <td key={f} className="text-right">{data[s]?.[f] ?? 0}명</td>)}</tr>)}</tbody>
    </table>
  )
}
