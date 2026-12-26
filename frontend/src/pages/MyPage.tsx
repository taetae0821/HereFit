import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { errorMessage } from '@/api/client.ts'
import { api } from '@/api/index.ts'
import { RequireLogin } from '@/components/RequireLogin.tsx'
import { Button, ButtonLink, Dialog, field } from '@/components/ui.tsx'
import { MEASUREMENT_KEYS } from '@/fitting/types.ts'
import { FITS } from '@/labels.ts'
import { BODY_FIELDS, useBody } from '@/store/body.ts'
import { useSession } from '@/store/session.ts'
import { toast } from '@/store/toast.ts'

export function MyPage() {
  return <RequireLogin title="마이페이지" reason="로그인하면 아바타와 옷장, 계정을 관리할 수 있습니다."><Mine /></RequireLogin>
}
function Mine() {
  const { email, createdAt, cart, wishlist, logout, leave } = useSession()
  const { measurements, preferredFit, saved } = useBody()
  const nav = useNavigate()
  const [leaving, setLeaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const out = async () => { try { await logout(); nav('/') } catch (e) { toast(errorMessage(e), { tone: 'error' }) } }
  const withdraw = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    try {
      await api.withdraw(String(new FormData(e.currentTarget).get('password')))
      setLeaving(false); leave(); nav('/')
      toast('탈퇴했습니다. 아바타와 옷장 기록을 모두 삭제했습니다.')
    } catch (err) { setError(errorMessage(err)) }
  }
  return (
    <div className="shell pt-10 md:pt-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[clamp(30px,3.6vw,52px)] font-bold tracking-tight">마이페이지</h1>
          <p className="mt-2 text-sub">{email}{createdAt && <span> / {new Date(createdAt).toLocaleDateString('ko-KR')} 가입</span>}</p>
        </div>
        <Button look="quiet" onClick={out}>로그아웃</Button>
      </div>
      <div className="mt-10 grid gap-x-16 gap-y-12 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="mb-4 text-xl font-bold">나의 아바타</h2>
          {measurements && saved === 'account' ? (
            <>
              <dl className="grid grid-cols-2 border-t border-line sm:gap-x-10">
                {MEASUREMENT_KEYS.map((k) => <div key={k} className="flex justify-between gap-2 border-b border-line py-3 pr-4 sm:pr-0"><dt>{BODY_FIELDS[k].label}</dt><dd className="font-semibold tabular-nums">{measurements[k]}cm</dd></div>)}
                <div className="flex justify-between gap-2 border-b border-line py-3 pr-4 sm:pr-0"><dt>선호 핏</dt><dd className="font-semibold">{FITS.find((f) => f.key === preferredFit)?.label}</dd></div>
              </dl>
              <ButtonLink to="/avatar" look="line" className="mt-6">수정하거나 삭제하기</ButtonLink>
            </>
          ) : <div className="border-t border-line pt-4"><p className="text-sub">계정에 저장된 아바타가 없습니다.</p><ButtonLink to="/avatar" look="accent" className="mt-5">나의 아바타 만들기</ButtonLink></div>}
        </section>
        <section>
          <h2 className="mb-4 text-xl font-bold">바로가기</h2>
          <ul className="border-t border-line">
            {[['/cart', '장바구니', `${cart?.totalQuantity ?? 0}개`], ['/wardrobe#wish', '관심 상품', `${wishlist.length}개`], ['/wardrobe', '나의 옷장', ''], ['/fitting', '가상 피팅룸', '']].map(([to, l, n]) => <li key={to}><Link to={to} className="flex justify-between border-b border-line py-4 hover:underline"><span>{l}</span><span className="text-sub tabular-nums">{n}</span></Link></li>)}
          </ul>
          <button type="button" onClick={() => { setError(null); setLeaving(true) }} className="mt-6 text-sm text-sub underline underline-offset-4 hover:text-tight">회원 탈퇴</button>
        </section>
      </div>
      <Dialog open={leaving} onClose={() => setLeaving(false)} title="정말 탈퇴할까요?">
        <p>신체 치수, 옷장, 코디, 장바구니, 관심 상품, 핏 후기가 모두 바로 삭제되며 되돌릴 수 없습니다.</p>
        <form onSubmit={withdraw} className="mt-6 grid gap-3">
          <label htmlFor="pw" className="font-semibold">비밀번호 확인</label>
          <input id="pw" name="password" type="password" required autoComplete="current-password" className={field} />
          {error && <p role="alert" className="text-tight">{error}</p>}
          <div className="mt-2 flex gap-2"><Button type="submit">탈퇴하기</Button><Button look="quiet" onClick={() => setLeaving(false)}>취소</Button></div>
        </form>
      </Dialog>
    </div>
  )
}
