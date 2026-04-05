import {
  BarChart3,
  LayoutDashboard,
  MessageSquareDot,
  ShieldAlert,
  ShoppingBag,
  Users,
} from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { Button } from '../components/ui'
import { useAuth } from '../lib/auth'
import { API_BASE_URL } from '../lib/config'
import { initials } from '../lib/utils'

const navigation = [
  { to: '/', label: 'Дашборд', icon: LayoutDashboard, end: true },
  { to: '/analytics', label: 'Статистика', icon: BarChart3 },
  { to: '/support', label: 'Техподдержка', icon: MessageSquareDot },
  { to: '/low-rating', label: 'Низкие оценки', icon: ShieldAlert },
  { to: '/orders', label: 'Все заказы', icon: ShoppingBag },
  { to: '/users', label: 'Пользователи', icon: Users },
]

export function ModeratorShell() {
  const { session, logout } = useAuth()

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-block">
          <div className="brand-mark">MC</div>
          <div>
            <div className="brand-title">Moderator Cabinet</div>
            <div className="brand-subtitle">Delivery Aggregator</div>
          </div>
        </div>

        <nav className="nav-stack">
          {navigation.map((item) => {
            const Icon = item.icon

            return (
              <NavLink
                key={item.to}
                className={({ isActive }) =>
                  isActive ? 'nav-link nav-link-active' : 'nav-link'
                }
                to={item.to}
                end={item.end}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="avatar-badge">{initials(session?.me.fullName ?? 'MO')}</div>
          <div>
            <strong>{session?.me.fullName}</strong>
            <p>{session?.me.email}</p>
            <small>{API_BASE_URL.replace(/\/$/, '')}</small>
          </div>
          <Button variant="ghost" onClick={logout}>
            Выйти
          </Button>
        </div>
      </aside>

      <main className="main-shell">
        <header className="topbar">
          <div>
            <div className="eyebrow">Realtime moderation desk</div>
            <h1>Единый контур контроля заказов и поддержки</h1>
          </div>
          <div className="pulse-card">
            <span className="pulse-dot" />
            <div>
              <strong>Синхронизация включена</strong>
              <p>WebSocket для чатов и выбранных заказов подключается автоматически.</p>
            </div>
          </div>
        </header>

        <div className="page-shell">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
