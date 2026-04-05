import { Badge } from './ui'
import {
  accountStatusLabels,
  chatStatusLabels,
  orderStatusLabels,
  organizationStatusLabels,
  productStatusLabels,
  roleLabels,
} from '../lib/utils'
import type {
  AccountRole,
  AccountStatus,
  ChatStatus,
  OrderStatus,
  OrganizationStatus,
  ProductStatus,
} from '../types/api'

export function OrderStatusPill({ status }: { status: OrderStatus }) {
  const tone =
    status === 'DELIVERED'
      ? 'success'
      : status === 'CANCELLED' || status === 'FAILED'
        ? 'danger'
        : status === 'READY_FOR_PICKUP' || status === 'ON_THE_WAY'
          ? 'warning'
          : 'info'

  return <Badge tone={tone}>{orderStatusLabels[status]}</Badge>
}

export function ChatStatusPill({ status }: { status: ChatStatus }) {
  return <Badge tone={status === 'OPEN' ? 'warning' : 'success'}>{chatStatusLabels[status]}</Badge>
}

export function AccountStatusPill({ status }: { status: AccountStatus }) {
  return (
    <Badge tone={status === 'ACTIVE' ? 'success' : 'danger'}>
      {accountStatusLabels[status]}
    </Badge>
  )
}

export function OrganizationStatusPill({ status }: { status: OrganizationStatus }) {
  return (
    <Badge tone={status === 'ACTIVE' ? 'success' : 'danger'}>
      {organizationStatusLabels[status]}
    </Badge>
  )
}

export function ProductStatusPill({ status }: { status: ProductStatus }) {
  return (
    <Badge tone={status === 'ACTIVE' ? 'success' : 'neutral'}>
      {productStatusLabels[status]}
    </Badge>
  )
}

export function RolePill({ role }: { role: AccountRole }) {
  const tone =
    role === 'COURIER'
      ? 'warning'
      : role === 'MERCHANT_ADMIN'
        ? 'info'
        : role === 'MODERATOR'
          ? 'neutral'
          : 'success'

  return <Badge tone={tone}>{roleLabels[role]}</Badge>
}
