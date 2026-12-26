import type { ReactNode } from 'react'
import { useSession } from '@/store/session.ts'
import { ButtonLink, useLoginTarget } from './ui.tsx'

export function RequireLogin({ title, reason, children }: { title: string; reason: string; children: ReactNode }) {
  const status = useSession((s) => s.status)
  const login = useLoginTarget()
  if (status === 'loading') return <div className="shell py-24 text-sub" role="status">불러오고 있습니다</div>
  if (status === 'guest') return (
    <div className="shell py-14">
      <h1 className="text-[32px] font-bold tracking-tight">{title}</h1>
      <p className="mt-3 text-sub">{reason}</p>
      <div className="mt-7 flex gap-2"><ButtonLink {...login}>로그인</ButtonLink><ButtonLink to="/signup" state={login.state} look="line">회원가입</ButtonLink></div>
    </div>
  )
  return children
}
