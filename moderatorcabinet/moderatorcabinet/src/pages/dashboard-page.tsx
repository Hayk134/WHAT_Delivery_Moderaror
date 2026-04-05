import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, ArrowUpRight, MessageCircle, TimerReset } from 'lucide-react'
import { listLowRatedOrders, listOrders, listSupportChats, listUsers } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatDateTime, formatTimeAgo, terminalOrderStatus } from '../lib/utils'
import { ChatStatusPill, OrderStatusPill, RolePill } from '../components/status-pill'
import { EmptyState, LoadingState, MetricCard, Panel } from '../components/ui'
import type { AccountRole } from '../types/api'

export function DashboardPage() {
  const { token } = useAuth()

  const ordersQuery = useQuery({
    queryKey: ['orders'],
    queryFn: () => listOrders(token!),
    enabled: Boolean(token),
  })

  const lowRatedQuery = useQuery({
    queryKey: ['low-rated-orders'],
    queryFn: () => listLowRatedOrders(token!),
    enabled: Boolean(token),
  })

  const chatsQuery = useQuery({
    queryKey: ['support-chats'],
    queryFn: () => listSupportChats(token!),
    enabled: Boolean(token),
  })

  const usersQuery = useQuery({
    queryKey: ['users'],
    queryFn: () => listUsers(token!),
    enabled: Boolean(token),
  })

  if (
    ordersQuery.isLoading ||
    lowRatedQuery.isLoading ||
    chatsQuery.isLoading ||
    usersQuery.isLoading
  ) {
    return (
      <LoadingState
        title="Собираем оперативную картину"
        description="Подтягиваем заказы, отзывы, чаты и список аккаунтов."
      />
    )
  }

  const orders = ordersQuery.data ?? []
  const lowRated = lowRatedQuery.data ?? []
  const chats = chatsQuery.data ?? []
  const users = usersQuery.data ?? []

  const activeOrders = orders.filter((order) => !terminalOrderStatus(order.status))
  const blockedUsers = users.filter((user) => user.status === 'BLOCKED')
  const openChats = chats.filter((chat) => chat.status === 'OPEN')
  const recentChats = [...chats].sort((left, right) => {
    const leftTime = left.messages.at(-1)?.createdAt ?? left.createdAt
    const rightTime = right.messages.at(-1)?.createdAt ?? right.createdAt
    return new Date(rightTime).getTime() - new Date(leftTime).getTime()
  })

  const recentLowRated = [...lowRated].sort(
    (left, right) =>
      new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  )

  const recentOrders = orders.slice().sort(
    (left, right) =>
      new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  )

  const roleBreakdown = users.reduce<Record<AccountRole, number>>(
    (accumulator, user) => ({
      ...accumulator,
      [user.role]: (accumulator[user.role] ?? 0) + 1,
    }),
    {
      CUSTOMER: 0,
      COURIER: 0,
      MERCHANT_ADMIN: 0,
      MODERATOR: 0,
    },
  )

  return (
    <div className="page-content">
      <section className="page-header">
        <div>
          <div className="eyebrow">Оперативная сводка</div>
          <h2>Командный обзор системы доставки</h2>
          <p>
            Ключевые зоны внимания: поддержка пользователей, проблемные заказы и
            ручные вмешательства по ролям.
          </p>
        </div>
      </section>

      <section className="metrics-grid">
        <MetricCard
          label="Открытые чаты"
          value={String(openChats.length)}
          hint="Активные обращения, требующие ответа"
          tone="warning"
        />
        <MetricCard
          label="Низкие оценки"
          value={String(lowRated.length)}
          hint="Заказы с негативной обратной связью"
          tone="danger"
        />
        <MetricCard
          label="Активные доставки"
          value={String(activeOrders.length)}
          hint="Заказы не в финальном статусе"
          tone="neutral"
        />
        <MetricCard
          label="Заблокированные аккаунты"
          value={String(blockedUsers.length)}
          hint="Пользователи и курьеры вне системы"
          tone="success"
        />
      </section>

      <section className="workspace-grid workspace-grid-scrollable">
        <Panel className="list-panel list-panel-scrollable">
          <div className="section-title">
            <div>
              <h3>Критические отзывы</h3>
              <p>Последние заказы, которые уже попали в очередь модерации.</p>
            </div>
            <Link className="inline-link" to="/low-rating">
              Открыть очередь <ArrowUpRight size={16} />
            </Link>
          </div>

          {recentLowRated.length ? (
            <div className="list-scroll-area">
              <div className="stack-list compact-list">
                {recentLowRated.map((order) => (
                  <Link
                    key={order.id}
                    className="summary-card"
                    to={`/low-rating?order=${order.id}`}
                  >
                    <div className="summary-card-top">
                      <strong>Заказ #{order.id}</strong>
                      <OrderStatusPill status={order.status} />
                    </div>
                    <p>{order.deliveryAddress}</p>
                    <div className="summary-meta">
                      <span><AlertTriangle size={14} /> Оценка: {order.rating ?? 'нет'}</span>
                      <span><TimerReset size={14} /> {formatTimeAgo(order.updatedAt)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <EmptyState
              title="Очередь low-rating пуста"
              description="Сейчас заказы с низкой оценкой не требуют разбора."
            />
          )}
        </Panel>

        <Panel className="list-panel list-panel-scrollable">
          <div className="section-title">
            <div>
              <h3>Свежие сообщения</h3>
              <p>Последние чаты поддержки, доступные модератору.</p>
            </div>
            <Link className="inline-link" to="/support">
              Открыть чат-центр <ArrowUpRight size={16} />
            </Link>
          </div>

          {recentChats.length ? (
            <div className="list-scroll-area">
              <div className="stack-list compact-list">
                {recentChats.map((chat) => {
                  const lastMessage = chat.messages.at(-1)

                  return (
                    <Link
                      key={chat.id}
                      className="summary-card"
                      to={`/support?chat=${chat.id}`}
                    >
                      <div className="summary-card-top">
                        <strong>Чат #{chat.id}</strong>
                        <ChatStatusPill status={chat.status} />
                      </div>
                      <p>{lastMessage?.text ?? 'Пока без сообщений'}</p>
                      <div className="summary-meta">
                        <span><MessageCircle size={14} /> Клиент #{chat.customerAccountId}</span>
                        <span>{formatTimeAgo(lastMessage?.createdAt ?? chat.createdAt)}</span>
                      </div>
                    </Link>
                  )
                })}
              </div>
            </div>
          ) : (
            <EmptyState
              title="Чатов пока нет"
              description="Когда пользователи откроют обращения, они появятся в этой панели."
            />
          )}
        </Panel>
      </section>

      <section className="workspace-grid workspace-grid-scrollable">
        <Panel className="list-panel">
          <div className="section-title">
            <div>
              <h3>Ролевой состав</h3>
              <p>Быстрая декомпозиция списка аккаунтов по ролям.</p>
            </div>
          </div>
          <div className="chip-cloud">
            {Object.entries(roleBreakdown).map(([role, count]) => (
              <div key={role} className="chip-stat">
                <RolePill role={role as AccountRole} />
                <strong>{count}</strong>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="list-panel list-panel-scrollable">
          <div className="section-title">
            <div>
              <h3>Последние заказы</h3>
              <p>Быстрый срез по недавно обновленным доставкам.</p>
            </div>
            <Link className="inline-link" to="/orders">
              Полный реестр <ArrowUpRight size={16} />
            </Link>
          </div>

          <div className="list-scroll-area">
            <div className="stack-list compact-list">
              {recentOrders.map((order) => (
                <Link
                  key={order.id}
                  className="summary-card"
                  to={`/orders?order=${order.id}`}
                >
                  <div className="summary-card-top">
                    <strong>Заказ #{order.id}</strong>
                    <OrderStatusPill status={order.status} />
                  </div>
                  <p>{order.branchName} → {order.deliveryAddress}</p>
                  <div className="summary-meta">
                    <span>{formatDateTime(order.updatedAt)}</span>
                    <span>Клиент #{order.customerAccountId}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </Panel>
      </section>
    </div>
  )
}
