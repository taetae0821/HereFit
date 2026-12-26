import { ButtonLink } from '@/components/ui.tsx'

export function NotFoundPage() {
  return <div className="shell py-24"><h1 className="text-[40px] font-bold tracking-tight">없는 페이지입니다</h1><p className="mt-3 text-sub">주소가 바뀌었거나 잘못 입력되었습니다.</p><ButtonLink to="/" className="mt-7">홈으로</ButtonLink></div>
}
