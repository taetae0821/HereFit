import { won } from '@/labels.ts'

export function Price({ p }: { p: { price: number; originalPrice: number | null } }) {
  return (
    <p className="mt-3 flex flex-wrap items-baseline gap-x-3 tabular-nums">
      <span className="text-xl font-bold">{won(p.price)}</span>
      {p.originalPrice && <><s className="text-sub">{won(p.originalPrice)}</s><span className="text-sm font-semibold">{Math.round((1 - p.price / p.originalPrice) * 100)}% 할인</span></>}
    </p>
  )
}
