export type AccountRole =
  | 'CUSTOMER'
  | 'COURIER'
  | 'MERCHANT_ADMIN'
  | 'MODERATOR'

export type AccountStatus = 'ACTIVE' | 'BLOCKED'
export type ChatStatus = 'OPEN' | 'CLOSED'
export type OrganizationStatus = 'ACTIVE' | 'BLOCKED'
export type ProductStatus = 'ACTIVE' | 'ARCHIVED'
export type MeasureUnit = 'PIECE' | 'KILOGRAM'

export type OrderStatus =
  | 'AWAITING_STORE_CONFIRMATION'
  | 'ASSEMBLING'
  | 'READY_FOR_PICKUP'
  | 'COURIER_ASSIGNED'
  | 'PICKED_UP'
  | 'ON_THE_WAY'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'FAILED'

export interface AuthTokenResponse {
  accessToken: string
  refreshToken: string
  role: AccountRole
  accountId: number
  organizationId?: number | null
}

export interface AccountProfile {
  id: number
  email: string
  fullName: string
  role: AccountRole
  status: AccountStatus
  organizationId?: number | null
}

export interface SupportMessageResponse {
  id: number
  chatId: number
  senderAccountId: number
  senderRole: AccountRole
  text: string
  createdAt: string
}

export interface SupportChatResponse {
  id: number
  customerAccountId: number
  orderId?: number | null
  status: ChatStatus
  createdAt: string
  messages: SupportMessageResponse[]
}

export interface CourierInfoResponse {
  courierId: number
  courierName: string
}

export interface OrganizationResponse {
  id: number
  name: string
  legalName: string
  status: OrganizationStatus
}

export interface BranchResponse {
  id: number
  organizationId: number
  name: string
  address: string
  latitude: number
  longitude: number
  status: OrganizationStatus
}

export interface ProductResponse {
  id: number
  organizationId: number
  name: string
  measure: MeasureUnit
  priceMinor: number
  status: ProductStatus
}

export interface OrderItemResponse {
  productId: number
  productName: string
  measure: MeasureUnit
  quantity: number
  priceMinor: number
  lineTotalMinor: number
}

export interface OrderStatusHistoryResponse {
  status: OrderStatus
  changedBy: string
  changedAt: string
  note?: string | null
}

export interface OrderResponse {
  id: number
  customerAccountId: number
  organizationId: number
  branchId: number
  branchName: string
  branchAddress: string
  branchLatitude: number
  branchLongitude: number
  courier?: CourierInfoResponse | null
  courierLatitude?: number | null
  courierLongitude?: number | null
  status: OrderStatus
  deliveryAddress: string
  deliveryLatitude: number
  deliveryLongitude: number
  customerComment?: string | null
  subtotalMinor: number
  deliveryFeeMinor: number
  totalAmountMinor: number
  courierPayoutMinor: number
  rating?: number | null
  reviewComment?: string | null
  cancellationReason?: string | null
  createdAt: string
  updatedAt: string
  items: OrderItemResponse[]
  history: OrderStatusHistoryResponse[]
}

export interface OrderRealtimeEvent {
  type: string
  orderId: number
  status?: OrderStatus | null
  courierLatitude?: number | null
  courierLongitude?: number | null
  message?: string | null
  createdAt: string
}

export interface SupportChatRealtimeEvent {
  type: string
  chatId: number
  status?: ChatStatus | null
  message?: SupportMessageResponse | null
  createdAt: string
}

export interface LoginRequest {
  email: string
  password: string
}
