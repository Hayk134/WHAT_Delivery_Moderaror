import { Suspense, lazy } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import { LoadingState } from './components/ui'

const ModeratorShell = lazy(() =>
  import('./pages/moderator-shell').then((module) => ({
    default: module.ModeratorShell,
  })),
)
const DashboardPage = lazy(() =>
  import('./pages/dashboard-page').then((module) => ({
    default: module.DashboardPage,
  })),
)
const SupportPage = lazy(() =>
  import('./pages/support-page').then((module) => ({
    default: module.SupportPage,
  })),
)
const LowRatedPage = lazy(() =>
  import('./pages/low-rated-page').then((module) => ({
    default: module.LowRatedPage,
  })),
)
const AnalyticsPage = lazy(() =>
  import('./pages/analytics-page').then((module) => ({
    default: module.AnalyticsPage,
  })),
)
const OrdersPage = lazy(() =>
  import('./pages/orders-page').then((module) => ({
    default: module.OrdersPage,
  })),
)
const UsersPage = lazy(() =>
  import('./pages/users-page').then((module) => ({
    default: module.UsersPage,
  })),
)
const LoginPage = lazy(() =>
  import('./pages/login-page').then((module) => ({
    default: module.LoginPage,
  })),
)

function RouteLoader() {
  return (
    <div className="fullscreen-shell">
      <LoadingState
        title="Подгружаем раздел"
        description="Разворачиваем интерфейс и прикладную логику выбранного экрана."
      />
    </div>
  )
}

function ProtectedRoute() {
  const { session, isBootstrapping } = useAuth()
  const location = useLocation()

  if (isBootstrapping) {
    return (
      <div className="fullscreen-shell">
        <LoadingState
          title="Поднимаем пульт модерации"
          description="Проверяем токен, профиль и доступ к контуру модератора."
        />
      </div>
    )
  }

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}

function PublicOnlyRoute() {
  const { session } = useAuth()

  if (session) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

function AppRoutes() {
  return (
    <Suspense fallback={<RouteLoader />}>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<ModeratorShell />}>
            <Route index element={<DashboardPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/support" element={<SupportPage />} />
            <Route path="/low-rating" element={<LowRatedPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/users" element={<UsersPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  )
}
