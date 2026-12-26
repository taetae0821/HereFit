import { Link, useSearchParams } from 'react-router'
import { api } from '@/api/index.ts'
import type { SortBy } from '@/api/types.ts'
import { useLoad } from '@/api/useLoad.ts'
import { GridSkeleton, ProductGrid } from '@/components/ProductCard.tsx'
import { Empty, ErrorBox } from '@/components/ui.tsx'
import { CATEGORIES, SORTS } from '@/labels.ts'

export function ProductsPage() {
  const [params, setParams] = useSearchParams()
  const category = CATEGORIES.find((c) => c.key === params.get('category')) ?? null
  const sort: SortBy = SORTS.find((s) => s.key === params.get('sort'))?.key ?? 'RECOMMENDED'
  const q = (params.get('q') ?? '').slice(0, 50)
  const fit3d = params.get('fit3d') === 'true'
  const { data, error, loading, retry } = useLoad((s) => api.products({ category: category?.key, sort, q, fit3d, size: 60 }, s), [category?.key, sort, q, fit3d])
  const href = (key: string | null) => { const p = new URLSearchParams(params); if (key) p.set('category', key); else p.delete('category'); return `/products?${p}` }
  const set = (k: string, v: string | null) => setParams((p) => { if (v) p.set(k, v); else p.delete(k); return p }, { preventScrollReset: true })
  const tab = (on: boolean) => `block py-3 border-b-2 ${on ? 'border-ink font-semibold' : 'border-transparent text-sub hover:text-ink'}`
  return (
    <div className="shell pt-10 md:pt-14">
      <h1 className="text-[clamp(30px,3.6vw,52px)] font-bold tracking-tight">{q ? `‘${q}’ 검색 결과` : category?.label ?? '전체 상품'}</h1>
      <nav aria-label="카테고리" className="mt-6 overflow-x-auto border-b border-line">
        <ul className="flex gap-7 whitespace-nowrap">
          <li><Link to={href(null)} className={tab(!category)} aria-current={!category ? 'page' : undefined}>전체</Link></li>
          {CATEGORIES.map((c) => <li key={c.key}><Link to={href(c.key)} className={tab(category?.key === c.key)} aria-current={category?.key === c.key ? 'page' : undefined}>{c.label}</Link></li>)}
        </ul>
      </nav>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 py-5 text-[15px]">
        <span className="tabular-nums" role="status">{data ? `${data.total}개` : ' '}</span>
        <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" className="size-4 accent-ink" checked={fit3d} onChange={(e) => set('fit3d', e.target.checked ? 'true' : null)} />3D 피팅 가능</label>
        {q && <button type="button" className="underline underline-offset-4" onClick={() => set('q', null)}>검색어 지우기</button>}
        <select aria-label="정렬" value={sort} onChange={(e) => set('sort', e.target.value)} className="ml-auto h-10 bg-transparent pr-1">{SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select>
      </div>
      {error ? <ErrorBox message={error} onRetry={retry} /> : !data ? <GridSkeleton /> : data.items.length === 0
        ? <Empty title="조건에 맞는 상품이 없습니다"><Link to="/products" className="underline underline-offset-4">전체 상품 보기</Link></Empty>
        : <div className={`transition-opacity ${loading ? 'opacity-50' : ''}`}><ProductGrid items={data.items} /></div>}
    </div>
  )
}
