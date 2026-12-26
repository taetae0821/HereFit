import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { ApiError, errorMessage } from '@/api/client.ts'
import { api } from '@/api/index.ts'
import { Button, field } from '@/components/ui.tsx'
import { useSession } from '@/store/session.ts'

export const LoginPage = () => <AuthForm mode="login" />
export const SignupPage = () => <AuthForm mode="signup" />

function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const signup = mode === 'signup'
  const { status, enter } = useSession()
  const nav = useNavigate()
  const state = useLocation().state as { from?: string } | null
  const [error, setError] = useState<string | null>(null)
  const [fields, setFields] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  if (status === 'user' && !busy) return <Navigate to={state?.from ?? '/mypage'} replace />

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const email = String(f.get('email')).trim(), password = String(f.get('password'))
    setError(null); setFields({})
    if (signup && password !== f.get('confirm')) { setFields({ confirm: '비밀번호가 서로 다릅니다.' }); return }
    setBusy(true)
    try {
      await enter(await (signup ? api.signup(email, password) : api.login(email, password)))
      nav(state?.from ?? '/', { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.fields.length) setFields(Object.fromEntries(err.fields.map((x) => [x.field, x.message])))
      else setError(errorMessage(err))
      setBusy(false)
    }
  }
  const input = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement>, hint?: string) => (
    <div>
      <label htmlFor={name} className="mb-2 block font-semibold">{label}</label>
      <input id={name} name={name} required className={`${field} ${fields[name] ? 'border-tight' : ''}`} aria-invalid={!!fields[name]} aria-describedby={`${name}-d`} {...props} />
      <p id={`${name}-d`} className={`mt-1.5 text-sm ${fields[name] ? 'text-tight' : 'text-sub'}`}>{fields[name] ?? hint}</p>
    </div>
  )
  return (
    <div className="shell py-14 md:py-20">
      <div className="mx-auto max-w-md">
        <h1 className="text-[34px] font-bold tracking-tight">{signup ? '회원가입' : '로그인'}</h1>
        <form onSubmit={submit} className="mt-8 grid gap-5">
          {input('email', '이메일', { type: 'email', autoComplete: 'email', maxLength: 254, autoFocus: true })}
          {input('password', '비밀번호', { type: 'password', autoComplete: signup ? 'new-password' : 'current-password', minLength: 8, maxLength: 72 }, signup ? '8자 이상' : undefined)}
          {signup && input('confirm', '비밀번호 확인', { type: 'password', autoComplete: 'new-password' })}
          {error && <p role="alert" className="border border-tight px-4 py-3 text-tight">{error}</p>}
          <Button type="submit" busy={busy} className="h-14">{signup ? '가입하기' : '로그인'}</Button>
        </form>
        {signup && <p className="mt-4 text-sm text-sub">가입에는 이메일과 비밀번호만 사용합니다. 신체 치수는 아바타를 만들 때 따로 동의를 받습니다.</p>}
        <p className="mt-8 border-t border-line pt-6">{signup ? '이미 계정이 있으신가요?' : '아직 계정이 없으신가요?'} <Link to={signup ? '/login' : '/signup'} state={state} className="ml-2 font-semibold underline underline-offset-4">{signup ? '로그인' : '회원가입'}</Link></p>
      </div>
    </div>
  )
}
