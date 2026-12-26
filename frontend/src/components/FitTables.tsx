import type { Comparison, EaseStatus, PartResult } from '@/api/types.ts'
import type { GarmentSpec } from '@/fitting/types.ts'
import type { ProductDetail } from '@/api/types.ts'
import { EASE, SPEC_LABELS, signed } from '@/labels.ts'

export function Status({ status }: { status: EaseStatus }) {
  const e = EASE[status]
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold ${e.text}`}><span aria-hidden="true" className="grid size-4 place-items-center rounded-full text-[11px] leading-none text-white" style={{ background: e.hex }}>{e.mark}</span>{e.label}</span>
}

export function EaseList({ parts }: { parts: PartResult[] }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {parts.map((p) => (
        <li key={p.part} className="grid grid-cols-[6.5rem_1fr_auto] items-baseline gap-x-3 py-3">
          <span className="font-medium">{p.label}</span>
          <span className="tabular-nums">{p.ease === null ? '비교 불가' : `${signed(p.ease)}cm`}{p.estimated && <span className="ml-1.5 text-xs text-sub">추정 기준</span>}</span>
          <Status status={p.status} />
          <p className="col-span-full mt-1 text-sm text-sub">{p.description}</p>
        </li>
      ))}
    </ul>
  )
}

export function CompareTable({ c }: { c: Comparison }) {
  const [a, b] = c.items
  const same = a.productId === b.productId
  const head = (i: 0 | 1) => (
    <th scope="col" className="w-[36%] py-3 text-left align-bottom font-semibold">
      {!same && <span className="block text-xs font-normal text-sub">{c.items[i].name}</span>}{c.items[i].size}
      {c.closer === i && <span className="ml-2 text-xs text-accent">더 가까움</span>}
    </th>
  )
  return (
    <div>
      <p className="font-semibold">{c.summary}</p>
      <table className="mt-3 w-full border-t border-line text-[15px]">
        <thead><tr className="border-b border-line"><th className="py-3 text-left align-bottom text-sm font-normal text-sub">여유(cm)</th>{head(0)}{head(1)}</tr></thead>
        <tbody>
          {a.result.parts.map((p, i) => (
            <tr key={p.part} className="border-b border-line align-top">
              <th scope="row" className="py-3 text-left font-medium">{p.label}</th>
              {[p, b.result.parts[i]].map((q, k) => <td key={k} className="py-3"><span className="mb-1 block tabular-nums">{q.ease === null ? '실측 없음' : signed(q.ease)}</span><Status status={q.status} /></td>)}
            </tr>
          ))}
          <tr><th scope="row" className="py-3 text-left font-medium">예상 핏</th><td className="py-3">{a.result.expectedFitLabel ?? '판단 불가'}</td><td className="py-3">{b.result.expectedFitLabel ?? '판단 불가'}</td></tr>
        </tbody>
      </table>
    </div>
  )
}

export function SpecTable({ product, selected }: { product: ProductDetail; selected?: string | null }) {
  const cols = SPEC_LABELS.filter(([k]) => product.sizes.some((s) => s.measurement[k] != null))
  const cell = (m: GarmentSpec, k: keyof GarmentSpec) => m[k] ?? '없음'
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-max border-t border-line text-[15px] tabular-nums">
        <thead><tr className="border-b border-line text-sm text-sub"><th scope="col" className="py-3 pr-4 text-left font-normal">cm</th>{cols.map(([k, l]) => <th key={k} scope="col" className="px-3 py-3 text-right font-normal">{l}</th>)}</tr></thead>
        <tbody>{product.sizes.map((s) => <tr key={s.size} className={`border-b border-line ${s.size === selected ? 'bg-white font-semibold' : ''}`}><th scope="row" className="py-3 pr-4 text-left">{s.size}</th>{cols.map(([k]) => <td key={k} className="px-3 py-3 text-right">{cell(s.measurement, k)}</td>)}</tr>)}</tbody>
      </table>
      <p className="mt-3 text-sm text-sub">단면은 옷을 펼쳐 놓고 잰 폭입니다. 둘레와 비교할 때는 두 배로 계산합니다.</p>
    </div>
  )
}
