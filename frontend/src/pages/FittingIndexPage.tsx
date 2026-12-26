import { Navigate } from 'react-router'
import { api } from '@/api/index.ts'
import { useLoad } from '@/api/useLoad.ts'
import { ErrorBox } from '@/components/ui.tsx'

/** 마지막으로 입어본 상품, 없으면 첫 번째 반팔 티셔츠로 연다. */
export default function FittingIndexPage() {
  const last = Number(readLast())
  const { data, error, retry } = useLoad((s) => api.products({ category: 'TSHIRT', fit3d: true, size: 1 }, s), [])
  if (last > 0) return <Navigate to={`/fitting/${last}`} replace />
  if (error) return <div className="shell py-16"><ErrorBox message={error} onRetry={retry} /></div>
  if (!data) return <div className="shell py-24 text-sub" role="status">피팅룸을 준비하고 있습니다</div>
  if (!data.items[0]) return <div className="shell py-16"><ErrorBox message="입어볼 수 있는 상품이 없습니다." /></div>
  return <Navigate to={`/fitting/${data.items[0].id}`} replace />
}
const KEY = 'fittingo.lastFitting'
function readLast() { try { return sessionStorage.getItem(KEY) } catch { return null } }
export function rememberFitting(id: number | null) { try { if (id) sessionStorage.setItem(KEY, String(id)); else sessionStorage.removeItem(KEY) } catch { /* 저장소를 쓸 수 없으면 기억하지 않는다 */ } }
