import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate, useSearchParams } from 'react-router'
import { BRAND } from '@/config/brand.ts'
import { CATEGORIES } from '@/labels.ts'
import { useSession } from '@/store/session.ts'
import { useToasts } from '@/store/toast.ts'
import { Icon } from './Icon.tsx'

export function Layout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-ink focus:p-3 focus:text-paper">본문으로 건너뛰기</a>
      <Header />
      <main id="main" className="flex-1"><Outlet /></main>
      <Footer />
      <Toasts />
      <ScrollRestoration />
    </div>
  )
}

export const Wordmark = ({ className = '' }: { className?: string }) => <span className={`font-extrabold tracking-[-0.045em] ${className}`}>{BRAND.name}</span>

function Header() {
  const [menu, setMenu] = useState(false)
  const [cats, setCats] = useState(false)
  const [search, setSearch] = useState(false)
  const drop = useRef<HTMLDivElement>(null)
  const { status, cart } = useSession()
  const loc = useLocation()
  useEffect(() => { setMenu(false); setCats(false); setSearch(false) }, [loc])
  useEffect(() => {
    if (!cats) return
    const out = (e: Event) => { if (!drop.current?.contains(e.target as Node)) setCats(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setCats(false) }
    document.addEventListener('pointerdown', out); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc) }
  }, [cats])
  const link = ({ isActive }: { isActive: boolean }) => `flex h-16 items-center border-b-2 text-[15px] ${isActive ? 'border-ink font-semibold' : 'border-transparent hover:border-line'}`
  const count = cart?.totalQuantity ?? 0
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper">
      <div className="shell flex h-16 items-center gap-5 lg:gap-9">
        <button type="button" className="-ml-2 grid size-10 place-items-center lg:hidden" aria-label={menu ? '메뉴 닫기' : '메뉴 열기'} aria-expanded={menu} onClick={() => { setMenu(!menu); setSearch(false) }}><Icon name={menu ? 'close' : 'menu'} /></button>
        <Link to="/" aria-label={`${BRAND.name} 홈`}><Wordmark className="text-[22px]" /></Link>
        <nav aria-label="주 메뉴" className="hidden gap-8 lg:flex">
          <div ref={drop} className="relative">
            <button type="button" aria-expanded={cats} onClick={() => setCats(!cats)} className={`flex h-16 items-center gap-1 border-b-2 text-[15px] ${loc.pathname === '/products' ? 'border-ink font-semibold' : 'border-transparent hover:border-line'}`}>카테고리 <Icon name="chevron" size={16} /></button>
            {cats && (
              <ul className="absolute top-full left-0 w-52 border border-line bg-white py-2">
                <li><Link to="/products" className="block px-5 py-2.5 hover:bg-paper">전체 상품</Link></li>
                {CATEGORIES.map((c) => <li key={c.key}><Link to={`/products?category=${c.key}`} className="block px-5 py-2.5 hover:bg-paper">{c.label}</Link></li>)}
              </ul>
            )}
          </div>
          <NavLink to="/fitting" className={link}>가상 피팅룸</NavLink>
          <NavLink to="/wardrobe" className={link}>나의 옷장</NavLink>
          <NavLink to="/avatar" className={link}>나의 아바타</NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <SearchForm className="mr-2 hidden w-64 xl:flex" />
          <button type="button" aria-label="검색" aria-expanded={search} onClick={() => { setSearch(!search); setMenu(false) }} className="grid size-10 place-items-center xl:hidden"><Icon name="search" /></button>
          <Link to="/cart" aria-label={`장바구니, ${count}개`} className="relative grid size-10 place-items-center">
            <Icon name="bag" />
            {count > 0 && <span className="absolute top-1 right-0 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[11px] font-semibold text-white tabular-nums">{count}</span>}
          </Link>
          {status === 'user'
            ? <Link to="/mypage" aria-label="마이페이지" className="-mr-2 grid size-10 place-items-center"><Icon name="user" /></Link>
            : <Link to="/login" className="ml-1 text-[15px] whitespace-nowrap hover:underline">로그인</Link>}
        </div>
      </div>
      {search && <div className="shell border-t border-line py-3 xl:hidden"><SearchForm autoFocus /></div>}
      {menu && (
        <nav aria-label="모바일 메뉴" className="shell absolute inset-x-0 top-full h-[calc(100dvh-64px)] overflow-y-auto bg-paper py-6 lg:hidden">
          <ul className="grid text-2xl font-bold tracking-tight">
            {[['/fitting', '가상 피팅룸'], ['/avatar', '나의 아바타'], ['/wardrobe', '나의 옷장'], ['/mypage', '마이페이지']].map(([to, l]) => <li key={to}><Link to={to} className="block py-3">{l}</Link></li>)}
          </ul>
          <ul className="mt-6 grid grid-cols-2 border-t border-line pt-4">
            <li><Link to="/products" className="block py-3">전체 상품</Link></li>
            {CATEGORIES.map((c) => <li key={c.key}><Link to={`/products?category=${c.key}`} className="block py-3">{c.label}</Link></li>)}
          </ul>
        </nav>
      )}
    </header>
  )
}

function SearchForm({ className = '', autoFocus }: { className?: string; autoFocus?: boolean }) {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const q = params.get('q') ?? ''
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const v = String(new FormData(e.currentTarget).get('q') ?? '').trim()
    nav(v ? `/products?q=${encodeURIComponent(v)}` : '/products')
  }
  return (
    <form role="search" onSubmit={submit} className={`flex h-10 items-center border-b border-ink ${className}`}>
      <input key={q} name="q" defaultValue={q} autoFocus={autoFocus} maxLength={50} aria-label="상품 검색" placeholder="상품이나 브랜드 검색" className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-sub xl:text-[15px]" />
      <button aria-label="검색하기" className="grid size-9 place-items-center"><Icon name="search" size={18} /></button>
    </form>
  )
}

function Footer() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="shell flex flex-col gap-6 py-10 md:flex-row md:items-end md:justify-between">
        <div>
          <Wordmark className="text-3xl" />
          <p className="mt-1">{BRAND.slogan}</p>
        </div>
        <div className="max-w-xl text-sm text-sub md:text-right">
          <p>{BRAND.demoNotice}</p>
          <p className="mt-1">3D 착용 모습은 상품 실측을 이용한 근사이며 실제 착용 결과와 다를 수 있습니다.</p>
        </div>
      </div>
    </footer>
  )
}

function Toasts() {
  const { list, close } = useToasts()
  return (
    <div role="status" aria-live="polite" className="fixed inset-x-4 bottom-4 z-50 mx-auto grid max-w-md gap-2">
      {list.map((t) => (
        <div key={t.id} className={`rise flex items-center gap-4 px-5 py-4 text-[15px] text-white ${t.tone === 'error' ? 'bg-tight' : 'bg-ink'}`}>
          <span className="flex-1">{t.text}</span>
          {t.link && <Link to={t.link.to} onClick={() => close(t.id)} className="font-semibold whitespace-nowrap underline underline-offset-4">{t.link.label}</Link>}
          <button type="button" aria-label="알림 닫기" onClick={() => close(t.id)}><Icon name="close" size={16} /></button>
        </div>
      ))}
    </div>
  )
}
