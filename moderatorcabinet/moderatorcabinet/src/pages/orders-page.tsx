import { startTransition, useDeferredValue, useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { cancelOrder, listOrders } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useOrderRealtime } from '../lib/realtime'
import { formatDateTime, formatMoney, orderStatusLabels } from '../lib/utils'
import {
  OrderDetailBottom,
  OrderDetailMap,
  OrderDetailTop,
} from '../components/order-detail-panel'
import { OrderStatusPill } from '../components/status-pill'
import { EmptyState, Field, Input, LoadingState, Panel } from '../components/ui'
import type { OrderResponse, OrderStatus } from '../types/api'

const statusOptions: Array<{ value: 'ALL' | OrderStatus; label: string }> = [
  { value: 'ALL', label: 'Все статусы' },
  ...Object.entries(orderStatusLabels).map(([value, label]) => ({
    value: value as OrderStatus,
    label,
  })),
]

export function OrdersPage() {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | OrderStatus>('ALL')
  const [reason, setReason] = useState('')
  const deferredSearch = useDeferredValue(search)
  const selectedOrderId = Number(searchParams.get('order')) || null

  const ordersQuery = useQuery({
    queryKey: ['orders'],
    queryFn: () => listOrders(token!),
    enabled: Boolean(token),
  })

  const orders = (ordersQuery.data ?? [])
    .filter((order) => {
      if (statusFilter !== 'ALL' && order.status !== statusFilter) {
        return false
      }

      if (!deferredSearch.trim()) {
        return true
      }

      const haystack =
        `${order.id} ${order.deliveryAddress} ${order.branchName} ${order.customerAccountId}`.toLowerCase()
      return haystack.includes(deferredSearch.toLowerCase())
    })
    .sort(
      (left, right) =>
        new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
    )

  useEffect(() => {
    if (!orders.length || selectedOrderId) {
      return
    }

    startTransition(() => {
      setSearchParams({ order: String(orders[0].id) }, { replace: true })
    })
  }, [orders, selectedOrderId, setSearchParams])

  useOrderRealtime(selectedOrderId)

  const selectedOrder =
    orders.find((order) => order.id === selectedOrderId) ??
    (ordersQuery.data ?? []).find((order) => order.id === selectedOrderId) ??
    null

  const cancelMutation = useMutation({
    mutationFn: () => cancelOrder(token!, selectedOrderId!, reason.trim()),
    onSuccess: (nextOrder) => {
      queryClient.setQueryData<OrderResponse[] | undefined>(['orders'], (current) =>
        current?.map((order) => (order.id === nextOrder.id ? nextOrder : order)),
      )
      queryClient.setQueryData<OrderResponse[] | undefined>(['low-rated-orders'], (current) =>
        current?.map((order) => (order.id === nextOrder.id ? nextOrder : order)),
      )
      setReason('')
      toast.success(`Заказ #${nextOrder.id} отменен`)
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : 'Не удалось отменить заказ.')
    },
  })

  return (
    <div className="page-content">
      <section className="page-header">
        <div>
          <div className="eyebrow">Orders registry</div>
          <h2>Все заказы системы</h2>
          <p>
            Полный список доставок с детальной карточкой, картой и ручной отменой по
            причине.
          </p>
        </div>
      </section>

      <section className="order-board">
        <div className="workspace-grid workspace-grid-scrollable">
          <Panel className="list-panel list-panel-scrollable">
            <div className="section-title">
              <div>
                <h3>Лента заказов</h3>
                <p>{orders.length} записей с учетом активных фильтров.</p>
              </div>
            </div>

            <Field label="Поиск">
              <div className="search-field">
                <Search size={16} />
                <Input
                  placeholder="ID заказа, адрес клиента, филиал"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
            </Field>

            <Field label="Статус">
              <select
                className="select"
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as 'ALL' | OrderStatus)
                }
              >
                {statusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>

            <div className="list-scroll-area">
              {ordersQuery.isLoading ? (
                <LoadingState
                  title="Подгружаем реестр заказов"
                  description="Читаем список доставок из moderation API."
                />
              ) : orders.length ? (
                <div className="stack-list compact-list">
                  {orders.map((order) => (
                    <button
                      key={order.id}
                      className={order.id === selectedOrderId ? 'list-card active' : 'list-card'}
                      type="button"
                      onClick={() => setSearchParams({ order: String(order.id) })}
                    >
                      <div className="summary-card-top">
                        <strong>Заказ #{order.id}</strong>
                        <OrderStatusPill status={order.status} />
                      </div>
                      <p>{order.branchName} → {order.deliveryAddress}</p>
                      <div className="summary-meta">
                        <span>{formatMoney(order.totalAmountMinor)}</span>
                        <span>{formatDateTime(order.updatedAt)}</span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="Заказы не найдены"
                  description="Смените фильтры или дождитесь новых записей."
                />
              )}
            </div>
          </Panel>

          {ordersQuery.isLoading ? (
            <LoadingState
              title="Открываем карточку заказа"
              description="Правая панель появится после загрузки списка."
            />
          ) : (
            <OrderDetailTop order={selectedOrder} />
          )}
        </div>

        {ordersQuery.isLoading ? null : <OrderDetailMap order={selectedOrder} />}

        {ordersQuery.isLoading ? null : (
          <OrderDetailBottom
            order={selectedOrder}
            reason={reason}
            busy={cancelMutation.isPending}
            onReasonChange={setReason}
            onCancel={() => cancelMutation.mutate()}
          />
        )}
      </section>
    </div>
  )
}
