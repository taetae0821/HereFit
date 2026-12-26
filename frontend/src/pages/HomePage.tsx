import { Link } from 'react-router'
import { api, type ProductQuery } from '@/api/index.ts'
import { useLoad } from '@/api/useLoad.ts'
import { GridSkeleton, ProductGrid } from '@/components/ProductCard.tsx'
import { ButtonLink, ErrorBox } from '@/components/ui.tsx'
import { Icon } from '@/components/Icon.tsx'
import { BRAND } from '@/config/brand.ts'
import { CATEGORIES } from '@/labels.ts'
import { useBody } from '@/store/body.ts'

export function HomePage() {
  const has = useBody((s) => !!s.measurements)
  return (
    <>
      <section className="relative overflow-hidden bg-[#dbcfc1]">
        <picture>
          <source media="(max-width: 767px)" srcSet="/images/editorial/hero-mobile.webp" width={1080} height={1350} />
          <img src="/images/editorial/hero.webp" width={2400} height={1200} alt="올리브색 블루종을 입은 마네킹과 오트밀색 티셔츠를 입은 마네킹" fetchPriority="high" className="h-[min(118vw,78dvh)] w-full object-cover object-top md:h-[min(50vw,calc(100dvh-150px))] md:min-h-[460px] md:object-[70%_20%]" />
        </picture>
        <div className="shell static py-7 md:absolute md:inset-0 md:flex md:flex-col md:justify-end md:pb-[clamp(36px,5vw,80px)]">
          <h1 className="rise text-[clamp(44px,6.4vw,104px)] leading-[1.02] font-extrabold tracking-[-0.045em]">입어보고,<br />고르다.</h1>
          <p className="rise mt-4 max-w-md text-lg [animation-delay:80ms]">내 치수로 만든 아바타에 옷을 입혀 보고, 실측을 비교해 사이즈를 고르세요.</p>
          <div className="rise mt-7 flex flex-wrap gap-2 [animation-delay:160ms]">
            <ButtonLink to="/avatar" className="h-14 px-8">{has ? '나의 아바타 보기' : '나의 아바타 만들기'}</ButtonLink>
            <ButtonLink to="/fitting" look="line" className="h-14 px-8">바로 입어보기</ButtonLink>
          </div>
        </div>
      </section>

      <nav aria-label="카테고리" className="border-b border-line">
        <ul className="shell flex gap-7 overflow-x-auto py-5 whitespace-nowrap sm:gap-10">
          {CATEGORIES.map((c) => <li key={c.key}><Link to={`/products?category=${c.key}`} className="underline-offset-8 hover:underline">{c.label}</Link></li>)}
        </ul>
      </nav>

      <Shelf title="추천 상품" query={{ recommended: true, size: 8 }} more="/products" />

      <section className="mt-24 border-y border-line bg-white">
        <div className="shell grid items-center gap-8 py-10 lg:grid-cols-[3fr_2fr] lg:gap-16 lg:py-0">
          <img src="/images/editorial/sizes.webp" width={2000} height={1250} loading="lazy" alt="치수가 다른 마네킹 세 개가 같은 티셔츠 M 사이즈를 입은 모습" className="w-full" />
          <div className="lg:py-16">
            <h2 className="text-[clamp(28px,3vw,44px)] leading-tight font-bold tracking-tight">같은 M도<br />몸에 따라 다릅니다</h2>
            <p className="mt-4 max-w-md text-sub">사진의 세 마네킹은 모두 같은 티셔츠 M을 입었습니다. {BRAND.name}는 상품 실측과 내 치수의 차이를 부위별로 계산해 보여줍니다.</p>
            <ButtonLink to="/fitting" look="accent" className="mt-7">가상 피팅룸 열기</ButtonLink>
          </div>
        </div>
      </section>

      <Shelf title="인기 상품" query={{ sort: 'POPULAR', size: 4 }} more="/products?sort=POPULAR" />
      <Shelf title="3D로 입어볼 수 있는 티셔츠" query={{ fit3d: true, category: 'TSHIRT', size: 4 }} more="/products?fit3d=true" />
    </>
  )
}

function Shelf({ title, query, more }: { title: string; query: ProductQuery; more: string }) {
  const { data, error, retry } = useLoad((s) => api.products(query, s), [])
  return (
    <section className="shell pt-16 md:pt-20">
      <div className="mb-7 flex items-end justify-between gap-4">
        <h2 className="text-[clamp(24px,2.4vw,34px)] font-bold tracking-tight">{title}</h2>
        <Link to={more} className="flex items-center gap-1.5 whitespace-nowrap hover:underline">더 보기 <Icon name="arrow" size={16} /></Link>
      </div>
      {error ? <ErrorBox message={error} onRetry={retry} /> : data ? <ProductGrid items={data.items} /> : <GridSkeleton n={query.size} />}
    </section>
  )
}
