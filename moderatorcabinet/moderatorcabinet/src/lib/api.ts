import { apiFetch } from './http'
import type {
  AccountProfile,
  AuthTokenResponse,
  LoginRequest,
  OrganizationResponse,
  OrderResponse,
  ProductResponse,
  SupportChatResponse,
} from '../types/api'

export function login(request: LoginRequest) {
  return apiFetch<AuthTokenResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify(request),
  })
}

export function getMe(token: string) {
  return apiFetch<AccountProfile>('/api/v1/auth/me', {}, token)
}

export function listSupportChats(token: string) {
  return apiFetch<SupportChatResponse[]>('/api/v1/moderation/support/chats', {}, token)
}

export function getSupportChat(token: string, chatId: number) {
  return apiFetch<SupportChatResponse>(
    `/api/v1/moderation/support/chats/${chatId}`,
    {},
    token,
  )
}

export function sendSupportMessage(token: string, chatId: number, text: string) {
  return apiFetch<SupportChatResponse>(
    `/api/v1/moderation/support/chats/${chatId}/messages`,
    {
      method: 'POST',
      body: JSON.stringify({ text }),
    },
    token,
  )
}

export function closeSupportChat(token: string, chatId: number) {
  return apiFetch<SupportChatResponse>(
    `/api/v1/moderation/support/chats/${chatId}/close`,
    { method: 'POST' },
    token,
  )
}

export function listLowRatedOrders(token: string) {
  return apiFetch<OrderResponse[]>('/api/v1/moderation/orders/low-rating', {}, token)
}

export function listOrders(token: string) {
  return apiFetch<OrderResponse[]>('/api/v1/moderation/orders', {}, token)
}

export function listUsers(token: string) {
  return apiFetch<AccountProfile[]>('/api/v1/moderation/users', {}, token)
}

export function listOrganizations(token: string) {
  return apiFetch<OrganizationResponse[]>('/api/v1/customer/organizations', {}, token)
}

export function listOrganizationCatalog(token: string, organizationId: number) {
  return apiFetch<ProductResponse[]>(
    `/api/v1/customer/organizations/${organizationId}/catalog`,
    {},
    token,
  )
}

export function cancelOrder(token: string, orderId: number, reason: string) {
  return apiFetch<OrderResponse>(
    `/api/v1/moderation/orders/${orderId}/cancel`,
    {
      method: 'POST',
      body: JSON.stringify({ reason }),
    },
    token,
  )
}

export function blockUser(token: string, userId: number, reason: string) {
  return apiFetch<AccountProfile>(
    `/api/v1/moderation/users/${userId}/block`,
    {
      method: 'POST',
      body: JSON.stringify({ reason }),
    },
    token,
  )
}

export function blockCourier(token: string, courierId: number, reason: string) {
  return apiFetch<AccountProfile>(
    `/api/v1/moderation/couriers/${courierId}/block`,
    {
      method: 'POST',
      body: JSON.stringify({ reason }),
    },
    token,
  )
}
