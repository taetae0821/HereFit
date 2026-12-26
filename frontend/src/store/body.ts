import { create } from 'zustand'
import { api } from '@/api/index.ts'
import { ApiError } from '@/api/client.ts'
import type { PreferredFit } from '@/api/types.ts'
import { MEASUREMENT_KEYS, type MeasurementKey, type Measurements } from '@/fitting/types.ts'

/** 치수를 입력하기 전에 보여주는 기본 마네킹. 권장 체형이나 비교 기준이 아니다. */
export const DEFAULT_BODY: Measurements = { height: 172, shoulder: 43, chest: 94, waist: 80, hip: 95, arm: 56, inseam: 77 }

/** 서버 검증 범위(BodyMeasurements.java)와 같다. */
export const BODY_FIELDS: Record<MeasurementKey, { label: string; min: number; max: number; how: string }> = {
  height: { label: '키', min: 140, max: 210, how: '맨발로 바닥에서 정수리까지' },
  shoulder: { label: '어깨너비', min: 30, max: 60, how: '왼쪽 어깨끝점에서 오른쪽 어깨끝점까지 직선' },
  chest: { label: '가슴둘레', min: 70, max: 140, how: '가슴에서 가장 나온 곳을 수평으로 한 바퀴' },
  waist: { label: '허리둘레', min: 54, max: 130, how: '몸통에서 가장 들어간 곳을 수평으로 한 바퀴' },
  hip: { label: '엉덩이둘레', min: 74, max: 140, how: '엉덩이에서 가장 나온 곳을 수평으로 한 바퀴' },
  arm: { label: '팔 길이', min: 42, max: 75, how: '어깨끝점에서 팔꿈치를 지나 손목뼈까지' },
  inseam: { label: '다리 안쪽 길이', min: 58, max: 100, how: '가랑이에서 바닥까지' },
}

type Saved = 'none' | 'session' | 'account'
interface BodyState {
  /** null 이면 아직 입력하지 않음 */
  measurements: Measurements | null
  preferredFit: PreferredFit
  consented: boolean
  saved: Saved
  loadError: string | null
  consent: () => void
  save: (m: Measurements, fit: PreferredFit, signedIn: boolean) => Promise<Saved>
  setPreferredFit: (fit: PreferredFit) => void
  loadAccount: () => Promise<void>
  remove: (signedIn: boolean) => Promise<void>
  clearLocal: () => void
}

/** 비로그인 치수는 이 탭의 sessionStorage에만 둔다. 탭을 닫으면 사라진다. */
const KEY = 'fittingo.body'
function readSession(): { measurements: Measurements; preferredFit: PreferredFit } | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
    if (!v) return null
    for (const k of MEASUREMENT_KEYS) {
      const n = v.measurements?.[k]
      if (typeof n !== 'number' || n < BODY_FIELDS[k].min || n > BODY_FIELDS[k].max) return null
    }
    return v
  } catch { return null }
}
const writeSession = (measurements: Measurements, preferredFit: PreferredFit) => {
  try { sessionStorage.setItem(KEY, JSON.stringify({ measurements, preferredFit })) } catch { /* 저장소를 막은 브라우저: 메모리에만 유지 */ }
}
const dropSession = () => { try { sessionStorage.removeItem(KEY) } catch { /* 위와 같음 */ } }

const first = readSession()
export const useBody = create<BodyState>((set, get) => ({
  measurements: first?.measurements ?? null,
  preferredFit: first?.preferredFit ?? 'REGULAR',
  consented: !!first,
  saved: first ? 'session' : 'none',
  loadError: null,
  consent: () => set({ consented: true }),
  async save(measurements, preferredFit, signedIn) {
    if (!signedIn) {
      writeSession(measurements, preferredFit)
      set({ measurements, preferredFit, saved: 'session' })
      return 'session'
    }
    if (get().saved === 'account') await api.updateAvatar(measurements, preferredFit)
    else {
      try { await api.createAvatar(measurements, preferredFit) } catch (e) {
        // 다른 기기에서 먼저 만든 경우
        if (e instanceof ApiError && e.code === 'AVATAR_EXISTS') await api.updateAvatar(measurements, preferredFit)
        else throw e
      }
    }
    dropSession()
    set({ measurements, preferredFit, saved: 'account' })
    return 'account'
  },
  /** 피팅 화면에서 잠깐 바꿔 보는 선호 핏. 계정 값은 아바타 화면에서 저장할 때만 바뀐다. */
  setPreferredFit(preferredFit) {
    const { measurements, saved } = get()
    if (measurements && saved === 'session') writeSession(measurements, preferredFit)
    set({ preferredFit })
  },
  async loadAccount() {
    try {
      const a = await api.avatar()
      if (!a) { set({ loadError: null, saved: get().measurements ? 'session' : 'none' }); return }
      dropSession()
      set({ measurements: a.measurements, preferredFit: a.preferredFit, consented: true, saved: 'account', loadError: null })
    } catch (e) {
      set({ loadError: e instanceof ApiError ? e.message : '아바타를 불러오지 못했습니다.' })
    }
  },
  async remove(signedIn) {
    if (signedIn && get().saved === 'account') await api.deleteAvatar()
    get().clearLocal()
  },
  clearLocal() {
    dropSession()
    set({ measurements: null, preferredFit: 'REGULAR', consented: false, saved: 'none', loadError: null })
  },
}))
