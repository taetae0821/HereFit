import { useState } from 'react'
import { api } from '@/api/index.ts'
import { errorMessage } from '@/api/client.ts'
import type { ProductDetail, Size, VariantView } from '@/api/types.ts'
import { useLoad } from '@/api/useLoad.ts'
import { toast } from '@/store/toast.ts'
import { ColorPicker, SizePicker } from './Choice.tsx'
import { Button, Dialog, ErrorBox } from './ui.tsx'

/** 상품 → 색상 → 사이즈를 차례로 고르는 창 */
export function VariantPicker({ open, onClose, title, action, kind = 'all', onPick }: { open: boolean; onClose: () => void; title: string; action: string; kind?: 'all' | 'top' | 'bottom'; onPick: (v: VariantView) => Promise<void> | void }) {
  return <Dialog open={open} onClose={onClose} title={title}><Body {...{ action, kind, onPick, onClose }} /></Dialog>
}
function Body({ action, kind, onPick, onClose }: { action: string; kind: 'all' | 'top' | 'bottom'; onPick: (v: VariantView) => Promise<void> | void; onClose: () => void }) {
  const list = useLoad((s) => api.products({ size: 60 }, s), [])
  const [p, setP] = useState<ProductDetail | null>(null)
  const [color, setColor] = useState(0)
  const [size, setSize] = useState<Size | null>(null)
  const [busy, setBusy] = useState(false)
  const open = async (id: number) => {
    try { const d = await api.product(id); setP(d); setColor(d.colors[0].id); setSize(null) } catch (e) { toast(errorMessage(e), { tone: 'error' }) }
  }
  const done = async () => {
    const v = p?.variants.find((x) => x.colorId === color && x.size === size), c = p?.colors.find((x) => x.id === color)
    if (!p || !v || !c) return
    setBusy(true)
    try {
      await onPick({ variantId: v.id, productId: p.id, brand: p.brand, name: p.name, category: p.category, price: p.price, size: v.size, color: c.name, hex: c.hex, imageUrl: c.imageUrl, stock: v.stock, measurement: v.measurement })
      onClose()
    } catch (e) { toast(errorMessage(e), { tone: 'error' }) } finally { setBusy(false) }
  }
  if (list.error) return <ErrorBox message={list.error} onRetry={list.retry} />
  if (!list.data) return <p role="status" className="text-sub">상품을 불러오고 있습니다</p>
  if (p) return (
    <div className="grid gap-6 sm:grid-cols-[200px_1fr]">
      <img src={p.colors.find((c) => c.id === color)!.imageUrl} alt={p.name} className="aspect-4/5 w-32 object-cover sm:w-full" />
      <div className="grid content-start gap-6">
        <div><p className="text-sm text-sub">{p.brand}</p><p className="text-lg font-semibold">{p.name}</p><button type="button" onClick={() => setP(null)} className="mt-1 text-sm underline underline-offset-4">다른 상품 고르기</button></div>
        <ColorPicker colors={p.colors} value={color} onChange={setColor} />
        {/* 이미 가진 옷을 등록하는 용도이므로 재고와 관계없이 고를 수 있다 */}
        <SizePicker variants={p.variants.map((v) => ({ ...v, stock: Math.max(1, v.stock) }))} colorId={color} value={size} onChange={setSize} name="pick-size" />
        <Button onClick={done} busy={busy} disabled={!size}>{action}</Button>
      </div>
    </div>
  )
  const items = list.data.items.filter((x) => kind === 'all' || (x.category === 'PANTS') === (kind === 'bottom'))
  return (
    <ul className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4">
      {items.map((x) => <li key={x.id}><button type="button" onClick={() => void open(x.id)} className="block w-full text-left"><img src={x.imageUrl} alt="" loading="lazy" className="aspect-4/5 w-full object-cover" /><span className="mt-1.5 block text-sm">{x.name}</span></button></li>)}
    </ul>
  )
}
