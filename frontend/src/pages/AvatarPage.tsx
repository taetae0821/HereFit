import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ApiError, errorMessage } from '@/api/client.ts'
import type { PreferredFit } from '@/api/types.ts'
import { FitPicker } from '@/components/Choice.tsx'
import { Button, ButtonLink, Dialog, ErrorBox, Fold } from '@/components/ui.tsx'
import { MEASUREMENT_KEYS, type MeasurementKey, type Measurements } from '@/fitting/types.ts'
import { useBodyAsset, useSolvedBody } from '@/fitting/runtime.ts'
import { BODY_FIELDS, DEFAULT_BODY, useBody } from '@/store/body.ts'
import { useSession } from '@/store/session.ts'
import { toast } from '@/store/toast.ts'
import { FittingViewer } from '@/viewer/FittingViewer.tsx'

export default function AvatarPage() {
  const body = useBody()
  const status = useSession((s) => s.status)
  const signedIn = status === 'user'
  const nav = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from
  const [draft, setDraft] = useState<Measurements>(body.measurements ?? DEFAULT_BODY)
  const [fit, setFit] = useState<PreferredFit>(body.preferredFit)
  const [errors, setErrors] = useState<Partial<Record<MeasurementKey, string>>>({})
  const [saving, setSaving] = useState(false)
  const [asking, setAsking] = useState(false)
  // 계정의 아바타가 뒤늦게 도착하면 화면 값도 맞춘다
  useEffect(() => { if (body.measurements) { setDraft(body.measurements); setFit(body.preferredFit) } }, [body.measurements]) // eslint-disable-line react-hooks/exhaustive-deps

  const { asset } = useBodyAsset()
  const solved = useSolvedBody(asset, draft)
  const dirty = !body.measurements || (signedIn && body.saved !== 'account') || fit !== body.preferredFit || MEASUREMENT_KEYS.some((k) => draft[k] !== body.measurements![k])

  const save = async () => {
    setSaving(true)
    setErrors({})
    try {
      const where = await body.save(draft, fit, signedIn)
      toast(where === 'account' ? '아바타를 계정에 저장했습니다.' : '아바타를 저장했습니다. 이 탭을 닫으면 지워집니다.')
      if (from) nav(from)
    } catch (e) {
      if (e instanceof ApiError) setErrors(Object.fromEntries(e.fields.map((f) => [f.field.replace('measurements.', ''), f.message])))
      toast(errorMessage(e), { tone: 'error' })
    } finally { setSaving(false) }
  }
  const remove = async () => {
    try {
      await body.remove(signedIn)
      setDraft(DEFAULT_BODY); setFit('REGULAR'); setAsking(false)
      toast('저장된 신체 치수를 삭제했습니다.')
    } catch (e) { toast(errorMessage(e), { tone: 'error' }) }
  }

  return (
    <div className="lg:grid lg:grid-cols-2">
      <div className="lg:sticky lg:top-16 lg:h-[calc(100dvh-65px)]">
        <FittingViewer figures={[{ id: 'me', measurements: draft }]} className="h-[56dvh] min-h-[360px] w-full lg:h-full" />
      </div>
      <div className="px-4 pt-8 pb-16 sm:px-8 lg:px-[clamp(24px,4vw,72px)] lg:pt-12">
        <h1 className="text-[32px] leading-tight font-bold tracking-tight">나의 아바타</h1>
        {body.loadError && <div className="mt-6"><ErrorBox message={body.loadError} onRetry={() => void body.loadAccount()} /></div>}
        {!body.consented ? <Consent onAgree={body.consent} /> : (
          <>
            <p className="mt-2 text-sub">값을 바꾸면 마네킹이 바로 따라 바뀝니다. 단위는 모두 cm입니다.</p>
            <div className="mt-6 border-t border-line">
              {MEASUREMENT_KEYS.map((k) => <Field key={k} k={k} value={draft[k]} error={errors[k]} onChange={(v) => setDraft((d) => ({ ...d, [k]: v }))} />)}
            </div>
            {solved && solved.maxErrorCm > 0.5 && (
              <p role="status" className="mt-4 text-sm text-tight">이 치수 조합은 마네킹이 정확히 표현하지 못합니다. 최대 {solved.maxErrorCm.toFixed(1)}cm 차이가 있습니다. 사이즈 추천은 입력한 값으로 계산합니다.</p>
            )}
            <div className="mt-8"><FitPicker value={fit} onChange={setFit} /></div>
            <div className="mt-8 flex flex-wrap gap-2">
              <Button look="accent" className="flex-1" onClick={save} busy={saving} disabled={!dirty || status === 'loading'}>{from ? '저장하고 돌아가기' : '아바타 저장'}</Button>
              <Button look="quiet" onClick={() => { setDraft(body.measurements ?? DEFAULT_BODY); setFit(body.measurements ? body.preferredFit : 'REGULAR'); setErrors({}) }}>초기화</Button>
            </div>
            <p className="mt-3 text-sm text-sub">
              {signedIn ? (body.saved === 'account' ? '계정에 저장되어 있으며 본인만 볼 수 있습니다.' : '저장하면 계정에 보관되며 본인만 볼 수 있습니다.')
                : <>로그인하지 않아 이 탭에만 보관하고, 탭을 닫으면 지워집니다. 계속 쓰려면 <Link to="/login" state={{ from: '/avatar' }} className="underline underline-offset-4">로그인</Link>하세요.</>}
            </p>
            {body.measurements && !dirty && <ButtonLink to="/fitting" look="line" className="mt-6 w-full">이 아바타로 입어보기</ButtonLink>}

            <div className="mt-8 border-b border-line">
              <Fold title="마네킹이 치수를 따라가는 방식">
                <p className="text-[15px] text-sub">부위마다 메시를 변형한 뒤, 줄자로 재듯 다시 재서 입력값과 같아질 때까지 맞춥니다. 아래는 지금 화면의 마네킹을 잰 값입니다. 머리, 손, 발 모양은 치수와 관계없이 일정합니다.</p>
                {solved && (
                  <table className="mt-4 w-full border-t border-line text-[15px] tabular-nums">
                    <thead><tr className="border-b border-line text-sm text-sub"><th scope="col" className="py-2 text-left font-normal">부위</th><th scope="col" className="py-2 text-right font-normal">입력</th><th scope="col" className="py-2 text-right font-normal">마네킹</th></tr></thead>
                    <tbody>{MEASUREMENT_KEYS.map((k) => <tr key={k} className="border-b border-line"><th scope="row" className="py-2 text-left font-normal">{BODY_FIELDS[k].label}</th><td className="text-right">{draft[k].toFixed(1)}</td><td className="text-right">{solved.measured[k].toFixed(1)}</td></tr>)}</tbody>
                  </table>
                )}
              </Fold>
              <Fold title="카메라로 치수 추정" aside="준비 중">
                <p className="text-[15px] text-sub">카메라 자세 인식으로 치수를 추정하는 기능은 아직 제공하지 않습니다. 제공하더라도 둘레는 정확히 잴 수 없어 추정값을 직접 고치는 단계를 거칩니다.</p>
              </Fold>
            </div>
            {body.saved !== 'none' && <button type="button" onClick={() => setAsking(true)} className="mt-6 text-sm text-sub underline underline-offset-4 hover:text-tight">저장된 치수 삭제</button>}
          </>
        )}
      </div>
      <Dialog open={asking} onClose={() => setAsking(false)} title="신체 치수를 삭제할까요?">
        <p>저장된 치수와 선호 핏이 지워지고 동의도 철회됩니다. 되돌릴 수 없습니다.</p>
        <div className="mt-6 flex gap-2"><Button onClick={remove}>삭제</Button><Button look="quiet" onClick={() => setAsking(false)}>취소</Button></div>
      </Dialog>
    </div>
  )
}

function Consent({ onAgree }: { onAgree: () => void }) {
  const [ok, setOk] = useState(false)
  return (
    <section className="mt-3">
      <p className="text-sub">치수를 입력하기 전에 이용 목적을 확인해 주세요.</p>
      <dl className="mt-6 border-t border-line">
        {[
          ['입력 항목', '키, 어깨너비, 가슴·허리·엉덩이둘레, 팔 길이, 다리 안쪽 길이, 선호 핏'],
          ['이용 목적', '3D 아바타 표시와 사이즈 추천. 다른 목적으로 쓰지 않습니다.'],
          ['보관', '로그인하면 삭제할 때까지 계정에, 로그인하지 않으면 이 탭에만 보관합니다. 추천을 계산할 때 서버로 전송하지만 비로그인 치수는 저장하지 않습니다.'],
          ['권리', '언제든 고치거나 삭제할 수 있습니다. 동의하지 않아도 기본 마네킹으로 옷을 볼 수 있습니다.'],
        ].map(([t, d]) => <div key={t} className="grid gap-1 border-b border-line py-4 sm:grid-cols-[7rem_1fr]"><dt className="font-semibold">{t}</dt><dd className="text-[15px]">{d}</dd></div>)}
      </dl>
      <label className="mt-6 flex cursor-pointer items-start gap-3">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-1 size-5 accent-accent" />
        <span>위 목적으로 신체 치수를 이용하는 데 동의합니다.</span>
      </label>
      <Button look="accent" className="mt-6 w-full" disabled={!ok} onClick={onAgree}>동의하고 치수 입력하기</Button>
    </section>
  )
}

function Field({ k, value, error, onChange }: { k: MeasurementKey; value: number; error?: string; onChange: (v: number) => void }) {
  const f = BODY_FIELDS[k]
  const [text, setText] = useState(String(value))
  useEffect(() => { setText(String(value)) }, [value])
  const n = Number(text)
  const invalid = text.trim() === '' || !Number.isFinite(n) || n < f.min || n > f.max
  const type = (t: string) => {
    setText(t)
    const v = Math.round(Number(t) * 10) / 10
    if (t.trim() !== '' && v >= f.min && v <= f.max) onChange(v)
  }
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 border-b border-line py-3">
      <div>
        <label htmlFor={`f-${k}`} className="font-semibold">{f.label}</label>
        <p id={`h-${k}`} className="text-sm text-sub">{f.how}</p>
      </div>
      <div className="flex items-baseline gap-1.5">
        <input id={`f-${k}`} type="number" inputMode="decimal" min={f.min} max={f.max} step={0.5} value={text} aria-invalid={invalid || !!error} aria-describedby={`h-${k}`}
          onChange={(e) => type(e.target.value)} onBlur={() => setText(String(value))}
          className={`h-11 w-20 border bg-white px-2 text-right text-lg font-semibold tabular-nums outline-none ${invalid || error ? 'border-tight' : 'border-line focus:border-ink'}`} />
        <span className="text-sm text-sub">cm</span>
      </div>
      <input type="range" aria-label={`${f.label} 슬라이더`} min={f.min} max={f.max} step={0.5} value={value} onChange={(e) => onChange(Number(e.target.value))}
        className="col-span-full" style={{ '--fill': `${((value - f.min) / (f.max - f.min)) * 100}%` } as React.CSSProperties} />
      {(invalid || error) && <p role="alert" className="col-span-full text-sm text-tight">{error ?? `${f.min}cm에서 ${f.max}cm 사이로 입력해 주세요.`}</p>}
    </div>
  )
}
