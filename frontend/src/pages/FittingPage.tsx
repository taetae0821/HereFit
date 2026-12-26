import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { api } from '@/api/index.ts'
import { errorMessage } from '@/api/client.ts'
import type { ProductDetail, Size, SizeResult } from '@/api/types.ts'
import { useLoad } from '@/api/useLoad.ts'
import { ColorPicker, FitPicker, SizePicker } from '@/components/Choice.tsx'
import { CompareTable, EaseList, SpecTable } from '@/components/FitTables.tsx'
import { Price } from '@/components/Price.tsx'
import { Button, ButtonLink, ErrorBox, Fold } from '@/components/ui.tsx'
import { WishButton } from '@/components/WishButton.tsx'
import { neutralBottom, neutralTop } from '@/fitting/defaults.ts'
import type { GarmentLook, ZoneColors } from '@/fitting/meshes.tsx'
import type { Measurements } from '@/fitting/types.ts'
import { EASE, PART_ZONE, SIZES, wornImage } from '@/labels.ts'
import { DEFAULT_BODY, useBody } from '@/store/body.ts'
import { useSession } from '@/store/session.ts'
import { toast } from '@/store/toast.ts'
import { FittingViewer, type Figure } from '@/viewer/FittingViewer.tsx'
import { rememberFitting } from './FittingIndexPage.tsx'

export default function FittingPage() {
  const id = Number(useParams().id)
  const { data, error, retry } = useLoad((s) => api.product(id, s), [id])
  useEffect(() => { if (error) rememberFitting(null); else if (data) rememberFitting(data.id) }, [data, error])
  if (error) return <div className="shell py-16"><ErrorBox message={error} onRetry={retry} /><Link to="/products" className="mt-6 inline-block underline underline-offset-4">상품 목록으로</Link></div>
  if (!data || data.id !== id) return <div className="grid min-h-[70dvh] lg:grid-cols-[3fr_2fr]" role="status" aria-label="상품을 불러오는 중"><div className="min-h-[60dvh] animate-pulse bg-stage" /></div>
  return <Room key={data.id} product={data} />
}

const lookOf = (p: ProductDetail, size: Size, colorId: number): GarmentLook => ({
  category: p.category,
  spec: p.sizes.find((s) => s.size === size)!.measurement,
  color: (p.colors.find((c) => c.id === colorId) ?? p.colors[0]).hex,
})
const zonesOf = (r: SizeResult | undefined): ZoneColors => Object.fromEntries((r?.parts ?? []).filter((p) => p.status !== 'UNKNOWN').map((p) => [PART_ZONE[p.part], EASE[p.status].hex]))

function Room({ product }: { product: ProductDetail }) {
  const { measurements, preferredFit, setPreferredFit } = useBody()
  const { status, setCart } = useSession()
  const nav = useNavigate(), loc = useLocation()
  const [params, setParams] = useSearchParams()
  const isBottom = product.category === 'PANTS'
  const m = measurements ?? DEFAULT_BODY
  const rec = useLoad((s) => (measurements ? api.recommend(product.id, measurements, preferredFit, s) : Promise.resolve(null)), [product.id, measurements, preferredFit])

  const available = product.sizes.map((s) => s.size)
  const wantColor = Number(params.get('color')) || (loc.state as { colorId?: number } | null)?.colorId
  const [colorId, setColorId] = useState(wantColor)
  const [picked, setPicked] = useState<Size | null>(available.find((s) => s === params.get('size')) ?? null)
  const color = product.colors.find((c) => c.id === colorId) ?? product.colors[0]
  // 고른 옵션을 주소에 남겨 새로고침하거나 로그인하고 돌아와도 유지한다
  useEffect(() => {
    if (!colorId && !picked) return
    setParams({ color: String(color.id), ...(picked && { size: picked }) }, { replace: true, state: loc.state, preventScrollReset: true })
  }, [colorId, picked]) // eslint-disable-line react-hooks/exhaustive-deps
  // 직접 고르기 전에는 추천 사이즈를 입혀 둔다
  const size: Size = picked ?? rec.data?.recommendedSize ?? available.find((s) => s === 'M') ?? available[0]
  // 추천이 오기 전의 임시 사이즈가 장바구니에 담기지 않게 한다
  const undecided = !!measurements && !picked && rec.loading

  const variant = product.variants.find((v) => v.size === size && v.colorId === color.id)
  const result = rec.data?.sizes.find((s) => s.size === size)

  const [showEase, setShowEase] = useState(false)
  const [comparing, setComparing] = useState(false)
  const [other, setOther] = useState<{ product: ProductDetail; size: Size } | null>(null)
  const nextSize = SIZES.filter((s) => available.includes(s) && s !== size).sort((a, b) => Math.abs(SIZES.indexOf(a) - SIZES.indexOf(size) - 0.1) - Math.abs(SIZES.indexOf(b) - SIZES.indexOf(size) - 0.1))[0]
  const rival = other && !(other.product.id === product.id && other.size === size) ? other : nextSize ? { product, size: nextSize } : null
  const cmp = useLoad((s) => (comparing && measurements && rival
    ? api.compare([{ productId: product.id, size }, { productId: rival.product.id, size: rival.size }], measurements, preferredFit, s)
    : Promise.resolve(null)), [comparing, product.id, size, rival?.product.id, rival?.size, measurements, preferredFit])

  const dress = (id: string, label: string, look: GarmentLook, r: SizeResult | undefined): Figure => ({
    id, label, measurements: m,
    top: isBottom ? neutralTop(m) : look,
    bottom: isBottom ? look : neutralBottom(m),
    zones: showEase && r ? { on: isBottom ? 'bottom' : 'top', colors: zonesOf(r) } : null,
  })
  const figures: Figure[] = [dress('a', comparing && rival && rival.product.id !== product.id ? `${product.name} ${size}` : size, lookOf(product, size, color.id), result)]
  if (comparing && rival) {
    const same = rival.product.id === product.id
    figures.push(dress('b', same ? rival.size : `${rival.product.name} ${rival.size}`, lookOf(rival.product, rival.size, same ? color.id : rival.product.colors[0].id), cmp.data?.items[1].result))
  }

  const [adding, setAdding] = useState(false)
  const add = async () => {
    if (!variant) return
    if (status !== 'user') { toast('장바구니는 로그인 후 사용할 수 있습니다.'); nav('/login', { state: { from: loc.pathname + loc.search } }); return }
    setAdding(true)
    try {
      setCart(await api.addToCart(variant.id))
      toast(`${product.name} ${color.name} ${size}을(를) 담았습니다.`, { link: { to: '/cart', label: '장바구니 보기' } })
    } catch (e) { toast(errorMessage(e), { tone: 'error' }) } finally { setAdding(false) }
  }

  return (
    <div className="lg:grid lg:grid-cols-[3fr_2fr]">
      <div className="lg:sticky lg:top-16 lg:h-[calc(100dvh-65px)]">
        <FittingViewer figures={figures} focus={isBottom ? 'bottom' : 'top'} fallbackImage={wornImage(color.imageUrl)} className="h-[68dvh] min-h-[420px] w-full lg:h-full">
          <Link to="/avatar" state={{ from: loc.pathname + loc.search }} className="absolute top-4 right-4 flex h-10 items-center bg-white px-4 text-sm font-semibold hover:bg-paper">{measurements ? '치수 수정' : '내 치수 입력'}</Link>
        </FittingViewer>
      </div>

      <div className="px-4 pt-8 pb-16 sm:px-8 lg:px-[clamp(24px,3vw,56px)] lg:pt-10">
        <div className="flex items-start gap-5">
          <div className="min-w-0 flex-1">
            <p className="text-sub">{product.brand}</p>
            <h1 className="mt-1 text-[28px] leading-tight font-bold tracking-tight">{product.name}</h1>
            <Price p={product} />
          </div>
          <Link to={`/products/${product.id}`} aria-label="상품 상세 보기" className="w-20 shrink-0 sm:w-24"><img src={color.imageUrl} alt={`${product.name} ${color.name}`} className="aspect-4/5 w-full object-cover" /></Link>
        </div>

        <div className="mt-8 grid gap-7">
          <ColorPicker colors={product.colors} value={color.id} onChange={setColorId} />
          <SizePicker variants={product.variants} colorId={color.id} value={size} onChange={setPicked} recommended={rec.data?.recommendedSize} />
          <Advice {...{ measurements, size, rec, preferredFit, setPreferredFit }} onPick={setPicked} from={loc.pathname + loc.search} />
          <div className="flex gap-2">
            <Button className="h-14 flex-1" onClick={add} busy={adding} disabled={undecided || !variant || variant.stock === 0}>{variant?.stock === 0 ? '품절된 옵션입니다' : '장바구니 담기'}</Button>
            <WishButton product={product} boxed />
          </div>
        </div>

        <div className="mt-8 border-b border-line">
          <Fold title="부위별 여유" aside={showEase && result ? '3D에 색으로 표시 중' : undefined} onToggle={setShowEase}>
            {!measurements ? <NeedBody from={loc.pathname + loc.search} /> : rec.error ? <ErrorBox message={rec.error} onRetry={rec.retry} /> : result && (
              <>
                <EaseList parts={result.parts} />
                <p className="mt-3 text-sm text-sub">상품 실측과 입력한 치수의 차이로 계산한 예상입니다. 옷이 주는 압력이나 당김을 측정한 값이 아닙니다.</p>
              </>
            )}
          </Fold>
          <Fold title="사이즈 비교" aside={comparing && rival ? '두 벌을 나란히 표시 중' : undefined} onToggle={setComparing}>
            {rival && <RivalPicker product={product} current={size} rival={rival} onChange={setOther} />}
            <div className="mt-5">
              {!measurements ? <NeedBody from={loc.pathname + loc.search} /> : cmp.error ? <ErrorBox message={cmp.error} onRetry={cmp.retry} /> : cmp.data ? <CompareTable c={cmp.data} /> : <p className="text-sub" role="status">비교하고 있습니다</p>}
            </div>
          </Fold>
          <Fold title="상품 실측"><SpecTable product={product} selected={size} /></Fold>
        </div>
        <p className="mt-5 text-sm text-sub">3D 착용 모습은 실측 치수로 만든 패턴을 몸 모양에 맞춰 늘어뜨린 근사입니다. 원단의 두께와 신축성은 반영하지 않으며 실제 착용 결과와 다를 수 있습니다. {isBottom ? '함께 입은 상의' : '함께 입은 하의'}는 참고용입니다.</p>
      </div>
    </div>
  )
}

function NeedBody({ from }: { from: string }) {
  return <div className="bg-white p-5"><p>내 치수를 입력하면 부위별로 비교할 수 있습니다.</p><ButtonLink to="/avatar" state={{ from }} look="accent" className="mt-4 h-11">치수 입력하기</ButtonLink></div>
}

function Advice({ measurements, size, rec, preferredFit, setPreferredFit, onPick, from }: {
  measurements: Measurements | null; size: Size
  rec: ReturnType<typeof useLoad<Awaited<ReturnType<typeof api.recommend>> | null>>
  preferredFit: Parameters<typeof api.recommend>[2]; setPreferredFit: (f: Parameters<typeof api.recommend>[2]) => void
  onPick: (s: Size) => void; from: string
}) {
  if (!measurements) return (
    <section className="border border-line bg-white p-5">
      <h2 className="font-semibold">지금은 기본 마네킹이 입고 있습니다</h2>
      <p className="mt-1 text-[15px] text-sub">내 치수를 입력하면 같은 체형의 마네킹에 입혀 보고 사이즈를 추천받을 수 있습니다.</p>
      <ButtonLink to="/avatar" state={{ from }} look="accent" className="mt-4 h-11">나의 아바타 만들기</ButtonLink>
    </section>
  )
  const r = rec.data, now = r?.sizes.find((s) => s.size === size)
  return (
    <section className="border border-line bg-white p-5" aria-busy={rec.loading}>
      {rec.error ? <ErrorBox message={rec.error} onRetry={rec.retry} /> : !r ? <p className="text-sub" role="status">사이즈를 계산하고 있습니다</p> : (
        <>
          <div className="flex items-baseline gap-3">
            <h2 className="font-semibold text-accent">추천 사이즈</h2>
            <p className="text-2xl font-extrabold text-accent">{r.recommendedSize ?? '없음'}</p>
            {r.recommendedSize && r.recommendedSize !== size && <button type="button" onClick={() => onPick(r.recommendedSize!)} className="ml-auto text-sm font-semibold underline underline-offset-4">추천 사이즈 입기</button>}
          </div>
          <ul className="mt-3 grid gap-1.5 text-[15px]">{r.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
          {now && <p className="mt-3 border-t border-line pt-3 text-[15px]"><span className="font-semibold">{size}의 예상 핏: {now.expectedFitLabel ?? '판단 불가'}</span>{now.differenceFromRecommended && <span className="mt-1 block text-sub tabular-nums">{now.differenceFromRecommended}</span>}</p>}
          <p className="mt-3 text-sm text-sub"><span className="font-semibold">확실성 {({ HIGH: '높음', MEDIUM: '보통', LOW: '낮음' } as const)[r.confidence]}.</span> {r.uncertainties.join(' ')}</p>
        </>
      )}
      <div className="mt-5"><FitPicker value={preferredFit} onChange={setPreferredFit} /></div>
    </section>
  )
}

function RivalPicker({ product, current, rival, onChange }: { product: ProductDetail; current: Size; rival: { product: ProductDetail; size: Size }; onChange: (r: { product: ProductDetail; size: Size }) => void }) {
  const list = useLoad((s) => api.products({ fit3d: true, size: 60 }, s), [])
  const [busy, setBusy] = useState(false)
  const options = useMemo(() => (list.data?.items ?? []).filter((p) => (p.category === 'PANTS') === (product.category === 'PANTS')), [list.data, product.category])
  const choose = async (id: number) => {
    if (id === product.id) { onChange({ product, size: SIZES.find((s) => s !== current && product.sizes.some((x) => x.size === s))! }); return }
    setBusy(true)
    try {
      const p = await api.product(id)
      onChange({ product: p, size: p.sizes.some((s) => s.size === current) ? current : p.sizes[0].size })
    } catch (e) { toast(errorMessage(e), { tone: 'error' }) } finally { setBusy(false) }
  }
  const select = 'h-11 min-w-0 border border-line bg-white px-3'
  return (
    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
      <span className="font-semibold">{current}와 비교할 옷</span>
      <select aria-label="비교할 상품" className={select} value={rival.product.id} disabled={busy} onChange={(e) => void choose(Number(e.target.value))}>
        <option value={product.id}>이 상품의 다른 사이즈</option>
        {options.filter((p) => p.id !== product.id).map((p) => <option key={p.id} value={p.id}>{p.brand} {p.name}</option>)}
      </select>
      <select aria-label="비교할 사이즈" className={select} value={rival.size} disabled={busy} onChange={(e) => onChange({ product: rival.product, size: e.target.value as Size })}>
        {rival.product.sizes.filter((s) => rival.product.id !== product.id || s.size !== current).map((s) => <option key={s.size}>{s.size}</option>)}
      </select>
    </div>
  )
}
