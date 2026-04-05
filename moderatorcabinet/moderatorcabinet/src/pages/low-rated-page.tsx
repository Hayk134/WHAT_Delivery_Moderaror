import { startTransition, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Clock3,
  MapPin,
  Search,
  Siren,
  Store,
  Truck,
  Wallet,
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { cancelOrder, listLowRatedOrders } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useOrderRealtime } from '../lib/realtime'
import { formatDateTime, formatMoney, formatTimeAgo } from '../lib/utils'
import {
  OrderDetailBottom,
  OrderDetailMap,
  OrderDetailTop,
} from '../components/order-detail-panel'
import { OrderStatusPill } from '../components/status-pill'
import { Badge, EmptyState, Field, Input, LoadingState, Panel } from '../components/ui'
import type { OrderResponse } from '../types/api'

function reviewPreview(text?: string | null) {
  if (!text?.trim()) {
    return 'Клиент поставил низкую оценку без текстового комментария.'
  }

  if (text.length <= 140) {
    return text
  }

  return `${text.slice(0, 137).trimEnd()}...`
}

export function LowRatedPage() {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [reason, setReason] = useState('')
  const deferredSearch = useDeferredValue(search)
  const selectedOrderId = Number(searchParams.get('order')) || null

  const lowRatedQuery = useQuery({
    queryKey: ['low-rated-orders'],
    queryFn: () => listLowRatedOrders(token!),
    enabled: Boolean(token),
  })

  const queue = (lowRatedQuery.data ?? [])
    .filter((order) => {
      if (!deferredSearch.trim()) {
        return true
      }

      const haystack =
        `${order.id} ${order.deliveryAddress} ${order.branchName} ${order.reviewComment ?? ''}`.toLowerCase()
      return haystack.includes(deferredSearch.toLowerCase())
    })
    .sort(
      (left, right) =>
        new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
    )

  const summary = useMemo(() => {
    const ratings = queue
      .map((order) => order.rating)
      .filter((rating): rating is number => rating != null)

    const averageRating = ratings.length
      ? (ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(1)
      : '0.0'

    return {
      total: queue.length,
      critical: queue.filter((order) => (order.rating ?? 0) <= 2).length,
      noComment: queue.filter((order) => !order.reviewComment?.trim()).length,
      averageRating,
    }
  }, [queue])

  useEffect(() => {
    if (!queue.length || selectedOrderId) {
      return
    }

    startTransition(() => {
      setSearchParams({ order: String(queue[0].id) }, { replace: true })
    })
  }, [queue, selectedOrderId, setSearchParams])

  useOrderRealtime(selectedOrderId)

  const selectedOrder = queue.find((order) => order.id === selectedOrderId) ?? null

  const cancelMutation = useMutation({
    mutationFn: () => cancelOrder(token!, selectedOrderId!, reason.trim()),
    onSuccess: (nextOrder) => {
      queryClient.setQueryData<OrderResponse[] | undefined>(['low-rated-orders'], (current) =>
        current?.map((order) => (order.id === nextOrder.id ? nextOrder : order)),
      )
      queryClient.setQueryData<OrderResponse[] | undefined>(['orders'], (current) =>
        current?.map((order) => (order.id === nextOrder.id ? nextOrder : order)),
      )
      setReason('')
      toast.success(`Инцидент по заказу #${nextOrder.id} обработан`)
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : 'Не удалось отменить заказ.')
    },
  })

  return (
    <div className="page-content">
      <section className="page-header">
        <div>
          <div className="eyebrow">Incident queue</div>
          <h2>Заказы с низкой оценкой</h2>
          <p>
            Приоритетная зона для разбора негатива, проверки таймлайна и ручной
            отмены.
          </p>
        </div>
      </section>

      <Panel className="hero-strip">
        <Siren size={18} />
        <div>
          <strong>Эскалационная очередь</strong>
          <p>
            Сначала проверьте отзыв, историю статусов и карту. Если инцидент
            подтвержден, отменяйте заказ с явной причиной для аудита.
          </p>
        </div>
      </Panel>

      <section className="stats-tiles">
        <div className="stat-tile">
          <span>Всего кейсов</span>
          <strong>{summary.total}</strong>
        </div>
        <div className="stat-tile">
          <span>Критичных</span>
          <strong>{summary.critical}</strong>
        </div>
        <div className="stat-tile">
          <span>Средняя оценка</span>
          <strong>{summary.averageRating}</strong>
        </div>
        <div className="stat-tile">
          <span>Без комментария</span>
          <strong>{summary.noComment}</strong>
        </div>
      </section>

      <section className="order-board">
        <div className="workspace-grid">
          <Panel className="list-panel">
            <div className="section-title">
              <div>
                <h3>Очередь low-rating</h3>
                <p>{queue.length} заказов требуют внимания модератора.</p>
              </div>
            </div>

            <Field label="Поиск">
              <div className="search-field">
                <Search size={16} />
                <Input
                  placeholder="ID заказа, адрес, магазин, текст отзыва"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
            </Field>

            {lowRatedQuery.isLoading ? (
              <LoadingState
                title="Собираем негативные кейсы"
                description="Загружаем очередь заказов с низкой оценкой."
              />
            ) : queue.length ? (
              <div className="stack-list incident-list">
                {queue.map((order) => {
                  const rating = order.rating ?? 0
                  const tone = rating <= 2 ? 'danger' : 'warning'

                  return (
                    <button
                      key={order.id}
                      className={
                        order.id === selectedOrderId
                          ? 'list-card incident-card active'
                          : 'list-card incident-card'
                      }
                      type="button"
                      onClick={() => setSearchParams({ order: String(order.id) })}
                    >
                      <div className="summary-card-top">
                        <div className="incident-title">
                          <strong>Заказ #{order.id}</strong>
                          <span>{formatTimeAgo(order.updatedAt)}</span>
                        </div>
                        <div className="incident-badges">
                          <Badge tone={tone}>
                            {rating ? `${rating}/5` : 'Нет оценки'}
                          </Badge>
                          <OrderStatusPill status={order.status} />
                        </div>
                      </div>

                      <p className="incident-review">{reviewPreview(order.reviewComment)}</p>

                      <div className="incident-facts">
                        <span className="incident-fact">
                          <Store size={14} />
                          {order.branchName}
                        </span>
                        <span className="incident-fact">
                          <MapPin size={14} />
                          {order.deliveryAddress}
                        </span>
                        <span className="incident-fact">
                          <Truck size={14} />
                          {order.courier?.courierName ?? 'Курьер не назначен'}
                        </span>
                        <span className="incident-fact">
                          <Wallet size={14} />
                          {formatMoney(order.totalAmountMinor)}
                        </span>
                        <span className="incident-fact">
                          <Clock3 size={14} />
                          {formatDateTime(order.updatedAt)}
                        </span>
                        <span className="incident-fact">
                          <AlertTriangle size={14} />
                          Клиент #{order.customerAccountId}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            ) : (
              <EmptyState
                title="Очередь пуста"
                description="Сейчас нет заказов с низкой оценкой."
              />
            )}
          </Panel>

          {lowRatedQuery.isLoading ? (
            <LoadingState
              title="Открываем карточку инцидента"
              description="Правая панель появится после загрузки очереди."
            />
          ) : (
            <OrderDetailTop order={selectedOrder} />
          )}
        </div>

        {lowRatedQuery.isLoading ? null : <OrderDetailMap order={selectedOrder} />}

        {lowRatedQuery.isLoading ? null : (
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
