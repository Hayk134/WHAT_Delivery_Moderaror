import { MapPin, Package2, Star, Wallet } from 'lucide-react'
import { MapPanel } from './map-panel'
import { Button, EmptyState, Field, Panel, Textarea } from './ui'
import { OrderStatusPill } from './status-pill'
import {
  formatDateTime,
  formatMoney,
  measureUnitLabels,
  terminalOrderStatus,
} from '../lib/utils'
import type { OrderResponse } from '../types/api'

export interface OrderDetailPanelProps {
  order: OrderResponse | null
  reason: string
  busy?: boolean
  onReasonChange: (value: string) => void
  onCancel: () => void
}

export function OrderDetailEmptyState() {
  return (
    <Panel className="detail-panel">
      <EmptyState
        title="Заказ не выбран"
        description="Выберите заказ слева, чтобы открыть полную информацию, историю статусов и карту."
      />
    </Panel>
  )
}

export function OrderDetailTop({ order }: Pick<OrderDetailPanelProps, 'order'>) {
  if (!order) {
    return <OrderDetailEmptyState />
  }

  return (
    <div className="detail-top-stack">
      <Panel className="detail-panel detail-main-panel">
        <div className="detail-header">
          <div>
            <div className="eyebrow">Заказ #{order.id}</div>
            <h2>Полная карточка заказа</h2>
          </div>
          <OrderStatusPill status={order.status} />
        </div>

        <div className="detail-grid">
          <div className="info-tile">
            <Package2 size={18} />
            <div>
              <span>Филиал</span>
              <strong>{order.branchName}</strong>
              <p>{order.branchAddress}</p>
            </div>
          </div>
          <div className="info-tile">
            <MapPin size={18} />
            <div>
              <span>Доставка</span>
              <strong>{order.deliveryAddress}</strong>
              <p>Клиент #{order.customerAccountId}</p>
            </div>
          </div>
          <div className="info-tile">
            <Wallet size={18} />
            <div>
              <span>Сумма</span>
              <strong>{formatMoney(order.totalAmountMinor)}</strong>
              <p>
                Товар {formatMoney(order.subtotalMinor)} + доставка{' '}
                {formatMoney(order.deliveryFeeMinor)}
              </p>
            </div>
          </div>
          <div className="info-tile">
            <Star size={18} />
            <div>
              <span>Оценка</span>
              <strong>{order.rating ?? 'Нет оценки'}</strong>
              <p>{order.reviewComment ?? 'Отзыва пока нет'}</p>
            </div>
          </div>
        </div>
      </Panel>

      <Panel className="nested-panel detail-composition-panel">
        <div className="section-title">
          <div>
            <h3>Состав заказа</h3>
            <p>{order.items.length} позиций в корзине.</p>
          </div>
        </div>

        <div className="detail-items-scroll">
          <div className="item-list">
            {order.items.map((item) => (
              <div key={`${item.productId}-${item.productName}`} className="item-row">
                <div>
                  <strong>{item.productName}</strong>
                  <p>
                    {item.quantity} {measureUnitLabels[item.measure]} ·{' '}
                    {formatMoney(item.priceMinor)}
                  </p>
                </div>
                <span>{formatMoney(item.lineTotalMinor)}</span>
              </div>
            ))}
          </div>
        </div>
      </Panel>
    </div>
  )
}

export function OrderDetailMap({ order }: Pick<OrderDetailPanelProps, 'order'>) {
  if (!order) {
    return <OrderDetailEmptyState />
  }

  return <MapPanel order={order} />
}

export function OrderDetailBottom({
  order,
  reason,
  busy,
  onReasonChange,
  onCancel,
}: OrderDetailPanelProps) {
  if (!order) {
    return (
      <div className="detail-bottom-grid">
        <OrderDetailEmptyState />
        <OrderDetailEmptyState />
        <OrderDetailEmptyState />
      </div>
    )
  }

  const canCancel = !terminalOrderStatus(order.status)

  return (
    <div className="detail-bottom-grid">
      <Panel className="nested-panel detail-bottom-panel">
        <div className="section-title">
          <div>
            <h3>История статусов</h3>
            <p>Последовательность переходов по заказу и комментарии к событиям.</p>
          </div>
        </div>

        <div className="detail-panel-body">
          <div className="timeline">
            {order.history.map((entry, index) => (
              <div key={`${entry.changedAt}-${entry.status}-${index}`} className="timeline-item">
                <div className="timeline-rail" />
                <div className="timeline-body">
                  <div className="timeline-heading">
                    <OrderStatusPill status={entry.status} />
                    <span>{formatDateTime(entry.changedAt)}</span>
                  </div>
                  <strong>{entry.changedBy}</strong>
                  <p>{entry.note ?? 'Без дополнительной заметки'}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Panel>

      <Panel className="nested-panel detail-bottom-panel">
        <div className="section-title">
          <div>
            <h3>Действия модератора</h3>
            <p>Ручная отмена заказа с обязательной причиной для аудита и проверки.</p>
          </div>
        </div>

        <div className="detail-panel-body detail-panel-body-grow">
          <Field
            label="Причина модераторской отмены"
            hint="Причина уйдет в `ModerationActionRequest.reason`."
          >
            <Textarea
              placeholder="Например: подтверждена жалоба клиента, некорректная сборка, нарушение SLA."
              value={reason}
              onChange={(event) => onReasonChange(event.target.value)}
            />
          </Field>
        </div>

        <div className="button-row detail-actions-row">
          <Button
            variant="danger"
            disabled={!canCancel || !reason.trim() || busy}
            onClick={onCancel}
          >
            {busy
              ? 'Отменяем...'
              : canCancel
                ? 'Отменить заказ'
                : 'Заказ уже завершен'}
          </Button>
        </div>
      </Panel>

      <Panel className="nested-panel detail-bottom-panel">
        <div className="section-title">
          <div>
            <h3>Контекст</h3>
            <p>Комментарий клиента, курьер и служебные данные по заказу.</p>
          </div>
        </div>

        <div className="detail-panel-body detail-panel-body-grow">
          <dl className="meta-list">
            <div>
              <dt>Создан</dt>
              <dd>{formatDateTime(order.createdAt)}</dd>
            </div>
            <div>
              <dt>Обновлен</dt>
              <dd>{formatDateTime(order.updatedAt)}</dd>
            </div>
            <div>
              <dt>Курьер</dt>
              <dd>{order.courier?.courierName ?? 'Пока не назначен'}</dd>
            </div>
            <div>
              <dt>Выплата курьеру</dt>
              <dd>{formatMoney(order.courierPayoutMinor)}</dd>
            </div>
            <div>
              <dt>Комментарий клиента</dt>
              <dd>{order.customerComment ?? 'Без комментария'}</dd>
            </div>
            <div>
              <dt>Причина отмены</dt>
              <dd>{order.cancellationReason ?? 'Не отменялся'}</dd>
            </div>
          </dl>
        </div>
      </Panel>
    </div>
  )
}

export function OrderDetailPanel(props: OrderDetailPanelProps) {
  return (
    <div className="detail-stack">
      <OrderDetailTop order={props.order} />
      <OrderDetailMap order={props.order} />
      <OrderDetailBottom {...props} />
    </div>
  )
}
