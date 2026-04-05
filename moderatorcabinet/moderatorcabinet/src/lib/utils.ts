import { clsx } from 'clsx'
import { format, formatDistanceToNowStrict } from 'date-fns'
import { ru } from 'date-fns/locale'
import type {
  AccountRole,
  AccountStatus,
  ChatStatus,
  MeasureUnit,
  OrderStatus,
  OrganizationStatus,
  ProductStatus,
} from '../types/api'

export function cn(...values: Array<string | false | null | undefined>) {
  return clsx(values)
}

export function formatMoney(minor: number) {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 2,
  }).format(minor / 100)
}

export function formatRating(value?: number | null, fractionDigits = 1) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'Нет оценок'
  }

  return new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value)
}

export function formatDateTime(value?: string | null) {
  if (!value) {
    return 'Нет данных'
  }

  return format(new Date(value), 'dd.MM.yyyy, HH:mm', { locale: ru })
}

export function formatTimeAgo(value?: string | null) {
  if (!value) {
    return 'только что'
  }

  return formatDistanceToNowStrict(new Date(value), {
    addSuffix: true,
    locale: ru,
  })
}

export function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export const roleLabels: Record<AccountRole, string> = {
  CUSTOMER: 'Пользователь',
  COURIER: 'Курьер',
  MERCHANT_ADMIN: 'Торговая компания',
  MODERATOR: 'Модератор',
}

export const accountStatusLabels: Record<AccountStatus, string> = {
  ACTIVE: 'Активен',
  BLOCKED: 'Заблокирован',
}

export const organizationStatusLabels: Record<OrganizationStatus, string> = {
  ACTIVE: 'Активна',
  BLOCKED: 'Заблокирована',
}

export const productStatusLabels: Record<ProductStatus, string> = {
  ACTIVE: 'В каталоге',
  ARCHIVED: 'Архив',
}

export const measureUnitLabels: Record<MeasureUnit, string> = {
  PIECE: 'шт.',
  KILOGRAM: 'кг',
}

export const chatStatusLabels: Record<ChatStatus, string> = {
  OPEN: 'Открыт',
  CLOSED: 'Закрыт',
}

export const orderStatusLabels: Record<OrderStatus, string> = {
  AWAITING_STORE_CONFIRMATION: 'Ждет подтверждения магазина',
  ASSEMBLING: 'Собирается',
  READY_FOR_PICKUP: 'Готов к выдаче',
  COURIER_ASSIGNED: 'Назначен курьер',
  PICKED_UP: 'Забран',
  ON_THE_WAY: 'В пути',
  DELIVERED: 'Доставлен',
  CANCELLED: 'Отменен',
  FAILED: 'Сбой доставки',
}

export function terminalOrderStatus(status: OrderStatus) {
  return status === 'DELIVERED' || status === 'CANCELLED' || status === 'FAILED'
}
