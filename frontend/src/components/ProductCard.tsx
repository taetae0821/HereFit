import { useState } from 'react'
import { Link } from 'react-router'
import type { ProductSummary } from '@/api/types.ts'
import { won, wornImage } from '@/labels.ts'
import { WishButton } from './WishButton.tsx'

export function ProductCard({ p, eager }: { p: ProductSummary; eager?: boolean }) {
  const [color, setColor] = useState(p.colors[0])
  const img = color?.imageUrl ?? p.imageUrl
  return (
    <article className="group relative min-w-0">
      <Link to={`/products/${p.id}`} className="block">
        <div className="relative aspect-4/5 overflow-hidden bg-[#e9e8e4]">
          <img src={img} alt={`${p.name} ${color?.name ?? ''}`} width={960} height={1200} loading={eager ? 'eager' : 'lazy'} className="size-full object-cover transition-opacity duration-300 group-hover:opacity-0" />
          <img src={wornImage(img)} alt="" width={960} height={1200} loading="lazy" className="absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        </div>
        <p className="mt-3 text-[13px] text-sub">{p.brand}</p>
        <h3 className="mt-0.5 truncate font-medium">{p.name}</h3>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <span className="font-semibold tabular-nums">{won(p.price)}</span>
          {p.originalPrice && <s className="text-sm text-sub tabular-nums">{won(p.originalPrice)}</s>}
        </p>
      </Link>
      <WishButton product={p} className="absolute top-2 right-2" />
      <div className="mt-2 flex items-center gap-1.5">
        {p.colors.map((c) => (
          <button key={c.id} type="button" aria-label={`${c.name} 색상 보기`} aria-pressed={c.id === color?.id} onClick={() => setColor(c)}
            className={`grid size-6 place-items-center rounded-full border ${c.id === color?.id ? 'border-ink' : 'border-transparent'}`}>
            <span className="size-4 rounded-full border border-black/15" style={{ background: c.hex }} />
          </button>
        ))}
        {p.fit3d && <Link to={`/fitting/${p.id}`} state={{ colorId: color?.id }} className="ml-auto text-[13px] font-semibold text-accent hover:underline">입어보기</Link>}
      </div>
    </article>
  )
}
export function ProductGrid({ items }: { items: ProductSummary[] }) {
  return <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:gap-x-6 xl:grid-cols-4">{items.map((p, i) => <ProductCard key={p.id} p={p} eager={i < 4} />)}</div>
}
export function GridSkeleton({ n = 8 }: { n?: number }) {
  return <div role="status" aria-label="상품을 불러오는 중" className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:gap-x-6 xl:grid-cols-4">{Array.from({ length: n }, (_, i) => <div key={i} className="animate-pulse"><div className="aspect-4/5 bg-line/60" /><div className="mt-3 h-4 w-2/3 bg-line/60" /><div className="mt-2 h-4 w-1/3 bg-line/60" /></div>)}</div>
}
