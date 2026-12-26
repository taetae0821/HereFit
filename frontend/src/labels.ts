import type { EaseStatus, FitPart, PreferredFit, Size, SortBy } from '@/api/types.ts'
import type { Zone } from '@/fitting/pattern.ts'
import type { Category, GarmentSpec } from '@/fitting/types.ts'

export const CATEGORIES: { key: Category; label: string }[] = [
  { key: 'TSHIRT', label: '반팔 티셔츠' },
  { key: 'LONG_SLEEVE', label: '긴팔' },
  { key: 'HOODIE', label: '후드' },
  { key: 'SHIRT', label: '셔츠' },
  { key: 'PANTS', label: '바지' },
  { key: 'OUTER', label: '아우터' },
]
export const FITS: { key: PreferredFit; label: string }[] = [
  { key: 'SLIM', label: '슬림핏' }, { key: 'REGULAR', label: '레귤러핏' }, { key: 'LOOSE', label: '루즈핏' }, { key: 'OVERSIZED', label: '오버핏' },
]
export const SORTS: { key: SortBy; label: string }[] = [
  { key: 'RECOMMENDED', label: '추천순' }, { key: 'POPULAR', label: '인기순' }, { key: 'PRICE_ASC', label: '낮은 가격순' }, { key: 'PRICE_DESC', label: '높은 가격순' },
]
export const SIZES: Size[] = ['S', 'M', 'L', 'XL']
export const EASE: Record<EaseStatus, { label: string; mark: string; text: string; hex: string }> = {
  TIGHT: { label: '여유 부족', mark: '−', text: 'text-tight', hex: '#d9483b' },
  ADEQUATE: { label: '적절한 여유', mark: '✓', text: 'text-adequate', hex: '#3a9d73' },
  ROOMY: { label: '여유 많음', mark: '+', text: 'text-roomy', hex: '#dc9a1f' },
  UNKNOWN: { label: '데이터 없음', mark: '?', text: 'text-sub', hex: '#9a9a96' },
}
export const PART_ZONE: Record<FitPart, Zone> = { SHOULDER: 'shoulder', CHEST: 'chest', WAIST: 'waist', HIP: 'hip', SLEEVE: 'sleeve', LENGTH: 'length' }
export const SPEC_LABELS: [keyof GarmentSpec, string][] = [
  ['shoulder', '어깨'], ['chestFlat', '가슴 단면'], ['length', '총장'], ['sleeve', '소매'], ['waistFlat', '허리 단면'],
  ['hipFlat', '엉덩이 단면'], ['thighFlat', '허벅지 단면'], ['rise', '밑위'], ['inseam', '안쪽 기장'], ['hemFlat', '밑단 단면'],
]
export const won = (n: number) => `${n.toLocaleString('ko-KR')}원`
export const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`
export const wornImage = (url: string) => url.replace(/\.webp$/, '-worn.webp')
