import type { Color, PreferredFit, Size, Variant } from '@/api/types.ts'
import { FITS, SIZES } from '@/labels.ts'

export function ColorPicker({ colors, value, onChange }: { colors: Color[]; value: number; onChange: (id: number) => void }) {
  const now = colors.find((c) => c.id === value)
  return (
    <fieldset>
      <legend className="mb-3 font-semibold">색상 <span className="ml-2 font-normal text-sub">{now?.name}</span></legend>
      <div className="flex flex-wrap gap-3">
        {colors.map((c) => (
          <label key={c.id} title={c.name} className="relative cursor-pointer rounded-full border border-transparent p-1 has-checked:border-ink has-focus-visible:outline-2 has-focus-visible:outline-accent">
            <input type="radio" name="color" className="sr-only" checked={c.id === value} onChange={() => onChange(c.id)} aria-label={c.name} />
            <span className="block size-8 rounded-full border border-black/15" style={{ background: c.hex }} />
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function SizePicker({ variants, colorId, value, onChange, recommended, name = 'size' }: { variants: Variant[]; colorId: number; value: Size | null; onChange: (s: Size) => void; recommended?: Size | null; name?: string }) {
  return (
    <fieldset>
      <legend className="mb-3 font-semibold">사이즈</legend>
      <div className="grid grid-cols-4 gap-2">
        {SIZES.map((s) => {
          const v = variants.find((x) => x.size === s && x.colorId === colorId)
          return (
            <label key={s} className={`relative grid h-14 place-content-center border text-center has-focus-visible:outline-2 has-focus-visible:outline-accent ${v ? 'cursor-pointer' : 'cursor-not-allowed text-line'} ${value === s ? 'border-ink bg-ink text-paper' : 'border-line bg-white hover:border-ink'}`}>
              <input type="radio" name={name} className="sr-only" disabled={!v} checked={value === s} onChange={() => onChange(s)} />
              <span className="leading-tight font-semibold">{s}</span>
              {v?.stock === 0 ? <span className="text-xs">품절</span> : recommended === s && <span className={`text-xs ${value === s ? '' : 'text-accent'}`}>추천</span>}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

export function FitPicker({ value, onChange, label = '선호 핏' }: { value: PreferredFit; onChange: (f: PreferredFit) => void; label?: string }) {
  return (
    <fieldset>
      <legend className="mb-3 font-semibold">{label}</legend>
      <div className="grid grid-cols-4 border border-line bg-white">
        {FITS.map((f) => (
          <label key={f.key} className="grid h-11 cursor-pointer place-items-center border-l border-line text-sm first:border-l-0 has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-2 has-focus-visible:outline-accent">
            <input type="radio" name="preferredFit" className="sr-only" checked={value === f.key} onChange={() => onChange(f.key)} />{f.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
