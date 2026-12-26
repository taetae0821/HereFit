import { StrictMode, lazy, Suspense, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider, useRouteError } from 'react-router'
import { Layout } from '@/components/Layout.tsx'
import { Button } from '@/components/ui.tsx'
import { BRAND } from '@/config/brand.ts'
import { CartPage } from '@/pages/CartPage.tsx'
import { HomePage } from '@/pages/HomePage.tsx'
import { LoginPage, SignupPage } from '@/pages/AuthPages.tsx'
import { MyPage } from '@/pages/MyPage.tsx'
import { NotFoundPage } from '@/pages/NotFoundPage.tsx'
import { ProductPage } from '@/pages/ProductPage.tsx'
import { ProductsPage } from '@/pages/ProductsPage.tsx'
import { useSession } from '@/store/session.ts'
import './index.css'

document.title = `${BRAND.name} | ${BRAND.slogan}`

// 3D가 필요한 화면만 따로 내려받는다
const page = (load: () => Promise<{ default: ComponentType }>) => {
  const C = lazy(load)
  return <Suspense fallback={<div className="shell py-24 text-sub" role="status">화면을 준비하고 있습니다</div>}><C /></Suspense>
}
function RouteError() {
  const e = useRouteError()
  console.error(e)
  return <div className="shell py-24"><h1 className="text-3xl font-bold">화면을 표시하지 못했습니다</h1><p className="mt-3 text-sub">새로고침하면 대부분 해결됩니다.</p><Button className="mt-6" onClick={() => location.reload()}>새로고침</Button></div>
}

const router = createBrowserRouter([{
  element: <Layout />,
  children: [{
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/products', element: <ProductsPage /> },
      { path: '/products/:id', element: <ProductPage /> },
      { path: '/fitting', element: page(() => import('@/pages/FittingIndexPage.tsx')) },
      { path: '/fitting/:id', element: page(() => import('@/pages/FittingPage.tsx')) },
      { path: '/avatar', element: page(() => import('@/pages/AvatarPage.tsx')) },
      { path: '/wardrobe', element: page(() => import('@/pages/WardrobePage.tsx')) },
      { path: '/cart', element: <CartPage /> },
      { path: '/mypage', element: <MyPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/signup', element: <SignupPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  }],
}])

void useSession.getState().init()
createRoot(document.getElementById('root')!).render(<StrictMode><RouterProvider router={router} /></StrictMode>)
