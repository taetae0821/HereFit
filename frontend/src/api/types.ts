import type { Category, GarmentSpec, Measurements } from '@/fitting/types.ts'

export type Size = 'S' | 'M' | 'L' | 'XL'
export type PreferredFit = 'SLIM' | 'REGULAR' | 'LOOSE' | 'OVERSIZED'
export type SortBy = 'RECOMMENDED' | 'POPULAR' | 'PRICE_ASC' | 'PRICE_DESC'
export type Feedback = 'SMALL' | 'TRUE_TO_SIZE' | 'LARGE'

export interface Color { id: number; name: string; hex: string; imageUrl: string }
export interface ProductSummary {
  id: number; brand: string; name: string; category: Category; price: number; originalPrice: number | null
  imageUrl: string; fit3d: boolean; colors: Color[]
}
export interface Variant { id: number; size: Size; colorId: number; color: string; stock: number; measurement: GarmentSpec }
export interface ProductDetail extends ProductSummary {
  description: string; modelUrl: string | null
  sizes: { size: Size; measurement: GarmentSpec }[]
  variants: Variant[]
}
export interface Page<T> { items: T[]; page: number; size: number; total: number }

export interface Me { authenticated: boolean; email: string | null; createdAt: string | null }
export interface Avatar { measurements: Measurements; preferredFit: PreferredFit; consentedAt: string; updatedAt: string }

export type FitPart = 'SHOULDER' | 'CHEST' | 'WAIST' | 'HIP' | 'SLEEVE' | 'LENGTH'
export type EaseStatus = 'TIGHT' | 'ADEQUATE' | 'ROOMY' | 'UNKNOWN'
export interface PartResult {
  part: FitPart; label: string; garment: number | null; body: number | null; ease: number | null
  status: EaseStatus; description: string; estimated: boolean
}
export interface SizeResult {
  size: Size; score: number | null; expectedFit: PreferredFit | null; expectedFitLabel: string | null
  parts: PartResult[]; differenceFromRecommended: string | null
}
export interface Recommendation {
  recommendedSize: Size | null; preferredFit: PreferredFit; preferredFitLabel: string
  confidence: 'HIGH' | 'MEDIUM' | 'LOW'; reasons: string[]; uncertainties: string[]; sizes: SizeResult[]
}
export interface Comparison {
  preferredFit: PreferredFit; preferredFitLabel: string
  items: { productId: number; brand: string; name: string; size: Size; result: SizeResult }[]
  closer: 0 | 1 | null; summary: string
}

export interface VariantView {
  variantId: number; productId: number; brand: string; name: string; category: Category; price: number
  size: Size; color: string; hex: string; imageUrl: string; stock: number; measurement: GarmentSpec
}
export interface Cart { items: { id: number; quantity: number; variant: VariantView }[]; totalQuantity: number; totalPrice: number }
export interface WardrobeItem { id: number; variant: VariantView; feedback: Feedback | null }
export interface Outfit { id: number; name: string; top: VariantView; bottom: VariantView }
export type FitReviewSummary = Partial<Record<Size, Partial<Record<Feedback, number>>>>
