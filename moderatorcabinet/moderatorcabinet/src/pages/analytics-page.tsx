import { startTransition, useDeferredValue, useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Ban, Building2, Search, Star, Truck } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  blockCourier,
  listOrders,
  listOrganizationCatalog,
  listOrganizations,
  listUsers,
} from '../lib/api'
import { useAuth } from '../lib/auth'
import {
  formatDateTime,
  formatMoney,
  formatRating,
  formatTimeAgo,
  measureUnitLabels,
} from '../lib/utils'
import {
  AccountStatusPill,
  OrganizationStatusPill,
  ProductStatusPill,
} from '../components/status-pill'
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  LoadingState,
  Panel,
  Textarea,
} from '../components/ui'
import type {
  AccountProfile,
  AccountStatus,
  OrderResponse,
  OrganizationResponse,
  OrganizationStatus,
  ProductResponse,
} from '../types/api'

interface CourierReviewItem {
  orderId: number
  rating: number
  comment: string | null
  updatedAt: string
  createdAt: string
  deliveryAddress: string
  branchName: string
  organizationId: number
  customerAccountId: number
  totalAmountMinor: number
}

interface CourierStatItem {
  id: number
  fullName: string
  email: string | null
  status: AccountStatus
  totalOrders: number
  completedOrders: number
  lowRatingOrders: number
  reviews: CourierReviewItem[]
  averageRating: number | null
  lastReviewAt: string | null
}

interface OrganizationSummary {
  id: number
  name: string
  legalName: string | null
  status: OrganizationStatus | null
  merchantAdmins: AccountProfile[]
  orderCount: number
  fallbackProducts: ProductResponse[]
}

const courierStatusFallback: AccountStatus = 'ACTIVE'

function updateSearchParam(
  searchParams: URLSearchParams,
  setSearchParams: ReturnType<typeof useSearchParams>[1],
  name: string,
  value: string,
  replace = false,
) {
  const next = new URLSearchParams(searchParams)
  next.set(name, value)
  setSearchParams(next, { replace })
}

function buildCourierStats(orders: OrderResponse[], users: AccountProfile[]) {
  const courierProfiles = new Map<number, { fullName: string; email: string | null; status: AccountStatus }>()

  users
    .filter((user) => user.role === 'COURIER')
    .forEach((user) => {
      courierProfiles.set(user.id, {
        fullName: user.fullName,
        email: user.email,
        status: user.status,
      })
    })

  const ordersByCourier = new Map<number, OrderResponse[]>()

  for (const order of orders) {
    if (!order.courier) {
      continue
    }

    const currentOrders = ordersByCourier.get(order.courier.courierId) ?? []
    currentOrders.push(order)
    ordersByCourier.set(order.courier.courierId, currentOrders)

    if (!courierProfiles.has(order.courier.courierId)) {
      courierProfiles.set(order.courier.courierId, {
        fullName: order.courier.courierName,
        email: null,
        status: courierStatusFallback,
      })
    }
  }

  return Array.from(courierProfiles.entries())
    .map(([courierId, profile]) => {
      const courierOrders = ordersByCourier.get(courierId) ?? []
      const reviews = courierOrders
        .filter((order): order is OrderResponse & { rating: number } => order.rating !== null && order.rating !== undefined)
        .map((order) => ({
          orderId: order.id,
          rating: order.rating,
          comment: order.reviewComment ?? null,
          updatedAt: order.updatedAt,
          createdAt: order.createdAt,
          deliveryAddress: order.deliveryAddress,
          branchName: order.branchName,
          organizationId: order.organizationId,
          customerAccountId: order.customerAccountId,
          totalAmountMinor: order.totalAmountMinor,
        }))
        .sort(
          (left, right) =>
            new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
        )

      const totalRating = reviews.reduce((sum, review) => sum + review.rating, 0)

      return {
        id: courierId,
        fullName: profile.fullName,
        email: profile.email,
        status: profile.status,
        totalOrders: courierOrders.length,
        completedOrders: courierOrders.filter((order) => order.status === 'DELIVERED').length,
        lowRatingOrders: reviews.filter((review) => review.rating <= 3).length,
        reviews,
        averageRating: reviews.length ? totalRating / reviews.length : null,
        lastReviewAt: reviews[0]?.updatedAt ?? null,
      } satisfies CourierStatItem
    })
    .sort((left, right) => {
      const leftRating = left.averageRating ?? Number.POSITIVE_INFINITY
      const rightRating = right.averageRating ?? Number.POSITIVE_INFINITY

      if (leftRating !== rightRating) {
        return leftRating - rightRating
      }

      if (left.lowRatingOrders !== right.lowRatingOrders) {
        return right.lowRatingOrders - left.lowRatingOrders
      }

      if (left.reviews.length !== right.reviews.length) {
        return right.reviews.length - left.reviews.length
      }

      return left.fullName.localeCompare(right.fullName, 'ru')
    })
}

function buildOrganizationSummaries(
  organizations: OrganizationResponse[],
  users: AccountProfile[],
  orders: OrderResponse[],
) {
  const organizationsMap = new Map<number, OrganizationSummary>()

  organizations.forEach((organization) => {
    organizationsMap.set(organization.id, {
      id: organization.id,
      name: organization.name,
      legalName: organization.legalName,
      status: organization.status,
      merchantAdmins: [],
      orderCount: 0,
      fallbackProducts: [],
    })
  })

  users
    .filter((user) => user.role === 'MERCHANT_ADMIN' && user.organizationId)
    .forEach((user) => {
      const organizationId = user.organizationId!
      const current =
        organizationsMap.get(organizationId) ??
        ({
          id: organizationId,
          name: `Организация #${organizationId}`,
          legalName: null,
          status: null,
          merchantAdmins: [],
          orderCount: 0,
          fallbackProducts: [],
        } satisfies OrganizationSummary)

      current.merchantAdmins = [...current.merchantAdmins, user]
      organizationsMap.set(organizationId, current)
    })

  const fallbackProductsByOrganization = new Map<number, Map<number, ProductResponse>>()

  orders.forEach((order) => {
    const organizationId = order.organizationId
    const current =
      organizationsMap.get(organizationId) ??
      ({
        id: organizationId,
        name: `Организация #${organizationId}`,
        legalName: null,
        status: null,
        merchantAdmins: [],
        orderCount: 0,
        fallbackProducts: [],
      } satisfies OrganizationSummary)

    current.orderCount += 1
    organizationsMap.set(organizationId, current)

    const products = fallbackProductsByOrganization.get(organizationId) ?? new Map<number, ProductResponse>()

    for (const item of order.items) {
      if (!products.has(item.productId)) {
        products.set(item.productId, {
          id: item.productId,
          organizationId,
          name: item.productName,
          measure: item.measure,
          priceMinor: item.priceMinor,
          status: 'ACTIVE',
        })
      }
    }

    fallbackProductsByOrganization.set(organizationId, products)
  })

  return Array.from(organizationsMap.values())
    .map((organization) => ({
      ...organization,
      merchantAdmins: organization.merchantAdmins.slice().sort((left, right) =>
        left.fullName.localeCompare(right.fullName, 'ru'),
      ),
      fallbackProducts: Array.from(
        fallbackProductsByOrganization.get(organization.id)?.values() ?? [],
      ).sort((left, right) => left.name.localeCompare(right.name, 'ru')),
    }))
    .sort((left, right) => left.name.localeCompare(right.name, 'ru'))
}

export function AnalyticsPage() {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [courierSearch, setCourierSearch] = useState('')
  const [organizationSearch, setOrganizationSearch] = useState('')
  const [productSearch, setProductSearch] = useState('')
  const [blockReason, setBlockReason] = useState('')
  const deferredCourierSearch = useDeferredValue(courierSearch)
  const deferredOrganizationSearch = useDeferredValue(organizationSearch)
  const deferredProductSearch = useDeferredValue(productSearch)
  const selectedCourierId = Number(searchParams.get('courier')) || null
  const selectedOrganizationId = Number(searchParams.get('org')) || null

  const ordersQuery = useQuery({
    queryKey: ['orders'],
    queryFn: () => listOrders(token!),
    enabled: Boolean(token),
  })

  const usersQuery = useQuery({
    queryKey: ['users'],
    queryFn: () => listUsers(token!),
    enabled: Boolean(token),
  })

  const organizationsQuery = useQuery({
    queryKey: ['organizations'],
    queryFn: () => listOrganizations(token!),
    enabled: Boolean(token),
    retry: false,
  })

  const catalogQuery = useQuery({
    queryKey: ['organization-catalog', selectedOrganizationId],
    queryFn: () => listOrganizationCatalog(token!, selectedOrganizationId!),
    enabled: Boolean(token && selectedOrganizationId),
    retry: false,
  })

  const orders = ordersQuery.data ?? []
  const users = usersQuery.data ?? []
  const organizations = organizationsQuery.data ?? []

  const courierStats = buildCourierStats(orders, users).filter((courier) => {
    if (!deferredCourierSearch.trim()) {
      return true
    }

    const haystack = `${courier.id} ${courier.fullName} ${courier.email ?? ''}`.toLowerCase()
    return haystack.includes(deferredCourierSearch.toLowerCase())
  })

  const organizationSummaries = buildOrganizationSummaries(organizations, users, orders).filter(
    (organization) => {
      if (!deferredOrganizationSearch.trim()) {
        return true
      }

      const haystack = `${organization.id} ${organization.name} ${organization.legalName ?? ''}`.toLowerCase()
      return haystack.includes(deferredOrganizationSearch.toLowerCase())
    },
  )

  useEffect(() => {
    if (!courierStats.length || selectedCourierId) {
      return
    }

    startTransition(() => {
      updateSearchParam(searchParams, setSearchParams, 'courier', String(courierStats[0].id), true)
    })
  }, [courierStats, searchParams, selectedCourierId, setSearchParams])

  useEffect(() => {
    if (!organizationSummaries.length || selectedOrganizationId) {
      return
    }

    startTransition(() => {
      updateSearchParam(
        searchParams,
        setSearchParams,
        'org',
        String(organizationSummaries[0].id),
        true,
      )
    })
  }, [organizationSummaries, searchParams, selectedOrganizationId, setSearchParams])

  useEffect(() => {
    setBlockReason('')
  }, [selectedCourierId])

  useEffect(() => {
    setProductSearch('')
  }, [selectedOrganizationId])

  const selectedCourier =
    courierStats.find((courier) => courier.id === selectedCourierId) ??
    buildCourierStats(orders, users).find((courier) => courier.id === selectedCourierId) ??
    null

  const selectedOrganization =
    organizationSummaries.find((organization) => organization.id === selectedOrganizationId) ??
    buildOrganizationSummaries(organizations, users, orders).find(
      (organization) => organization.id === selectedOrganizationId,
    ) ??
    null

  const fallbackCatalog = selectedOrganization?.fallbackProducts ?? []
  const catalogProducts =
    catalogQuery.isSuccess && catalogQuery.data
      ? catalogQuery.data
      : catalogQuery.isError
        ? fallbackCatalog
        : fallbackCatalog

  const visibleCatalogProducts = catalogProducts
    .filter((product) => {
      if (!deferredProductSearch.trim()) {
        return true
      }

      const haystack = `${product.id} ${product.name}`.toLowerCase()
      return haystack.includes(deferredProductSearch.toLowerCase())
    })
    .sort((left, right) => left.name.localeCompare(right.name, 'ru'))

  const blockMutation = useMutation({
    mutationFn: async () => {
      if (!selectedCourier) {
        throw new Error('Сначала выберите курьера.')
      }

      return blockCourier(token!, selectedCourier.id, blockReason.trim())
    },
    onSuccess: (account) => {
      queryClient.setQueryData<AccountProfile[] | undefined>(['users'], (current) => {
        if (!current) {
          return [account]
        }

        const exists = current.some((user) => user.id === account.id)

        if (!exists) {
          return [account, ...current]
        }

        return current.map((user) => (user.id === account.id ? account : user))
      })
      setBlockReason('')
      toast.success(`Курьер #${account.id} заблокирован`)
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : 'Не удалось заблокировать курьера.')
    },
  })

  if (ordersQuery.isLoading || usersQuery.isLoading) {
    return (
      <LoadingState
        title="Собираем статистику модератора"
        description="Подтягиваем заказы, профили курьеров и список торговых компаний."
      />
    )
  }

  if (ordersQuery.isError || usersQuery.isError) {
    const error = ordersQuery.error ?? usersQuery.error

    return (
      <Panel className="detail-panel detail-panel-scrollable">
        <EmptyState
          title="Не удалось собрать статистику"
          description={
            error instanceof Error
              ? error.message
              : 'Проверьте доступность moderation API и повторите попытку.'
          }
        />
      </Panel>
    )
  }

  return (
    <div className="page-content">
      <section className="page-header">
        <div>
          <div className="eyebrow">Moderator analytics</div>
          <h2>Статистика по курьерам и каталогам компаний</h2>
          <p>
            На одном экране можно проверить среднюю оценку курьера, прочитать все отзывы о нем
            и просмотреть номенклатуру торговых компаний для проверки правил площадки.
          </p>
        </div>
      </section>

      <Panel className="hero-strip">
        <AlertTriangle size={18} />
        <div>
          <strong>Рабочий контур модератора</strong>
          <p>
            Курьерская статистика собирается из реестра заказов moderation API. Каталог компаний
            запрашивается из API организаций, а если он временно недоступен, кабинет показывает
            резервный список товаров, уже встречавшихся в заказах.
          </p>
        </div>
      </Panel>

      <section className="page-section">
        <div className="section-headline">
          <div>
            <div className="eyebrow">Couriers</div>
            <h3>Курьеры под наблюдением</h3>
            <p>Средняя оценка, полная лента отзывов и быстрый переход к блокировке.</p>
          </div>
        </div>

        <section className="workspace-grid workspace-grid-scrollable">
          <Panel className="list-panel list-panel-scrollable">
            <div className="section-title">
              <div>
                <h3>Рейтинг курьеров</h3>
                <p>{courierStats.length} курьеров попали в текущую выборку.</p>
              </div>
            </div>

            <Field label="Поиск по курьеру">
              <div className="search-field">
                <Search size={16} />
                <Input
                  placeholder="ID, имя или email"
                  value={courierSearch}
                  onChange={(event) => setCourierSearch(event.target.value)}
                />
              </div>
            </Field>

            {courierStats.length ? (
              <div className="list-scroll-area">
                <div className="stack-list compact-list">
                {courierStats.map((courier) => (
                  <button
                    key={courier.id}
                    className={courier.id === selectedCourierId ? 'list-card active' : 'list-card'}
                    type="button"
                    onClick={() =>
                      updateSearchParam(
                        searchParams,
                        setSearchParams,
                        'courier',
                        String(courier.id),
                      )
                    }
                  >
                    <div className="summary-card-top">
                      <strong>{courier.fullName}</strong>
                      <AccountStatusPill status={courier.status} />
                    </div>
                    <p>{courier.email ?? 'Email недоступен в moderation API'}</p>
                    <div className="summary-meta">
                      <span><Star size={14} /> {formatRating(courier.averageRating)}</span>
                      <span>{courier.reviews.length} отзывов</span>
                      <span>{courier.totalOrders} заказов</span>
                    </div>
                  </button>
                ))}
                </div>
              </div>
            ) : (
              <EmptyState
                title="Курьеры не найдены"
                description="Смягчите поисковый запрос или дождитесь новых назначенных заказов."
              />
            )}
          </Panel>

          <Panel className="detail-panel detail-panel-scrollable">
            {selectedCourier ? (
              <>
                <div className="detail-header">
                  <div>
                    <div className="eyebrow">Курьер #{selectedCourier.id}</div>
                    <h2>{selectedCourier.fullName}</h2>
                  </div>
                  <AccountStatusPill status={selectedCourier.status} />
                </div>

                <div className="support-meta">
                  <span>{selectedCourier.email ?? 'Email не указан'}</span>
                  <span>Последний отзыв {formatTimeAgo(selectedCourier.lastReviewAt)}</span>
                </div>

                <div className="stats-tiles">
                  <div className="stat-tile">
                    <span>Средняя оценка</span>
                    <strong>{formatRating(selectedCourier.averageRating)}</strong>
                  </div>
                  <div className="stat-tile">
                    <span>Все отзывы</span>
                    <strong>{selectedCourier.reviews.length}</strong>
                  </div>
                  <div className="stat-tile">
                    <span>Заказы</span>
                    <strong>{selectedCourier.totalOrders}</strong>
                  </div>
                  <div className="stat-tile">
                    <span>Низкие оценки</span>
                    <strong>{selectedCourier.lowRatingOrders}</strong>
                  </div>
                </div>

                <Panel className="nested-panel">
                  <div className="section-title">
                    <div>
                      <h3>Отзывы о курьере</h3>
                      <p>Полная лента заказов с оценкой, которую оставил клиент.</p>
                    </div>
                  </div>

                  {selectedCourier.reviews.length ? (
                    <div className="stack-list">
                      {selectedCourier.reviews.map((review) => (
                        <article key={review.orderId} className="summary-card review-card">
                          <div className="summary-card-top">
                            <strong>Заказ #{review.orderId}</strong>
                            <Badge tone={review.rating <= 3 ? 'danger' : review.rating === 4 ? 'warning' : 'success'}>
                              {review.rating}/5
                            </Badge>
                          </div>
                          <p>{review.comment ?? 'Клиент ограничился оценкой без текстового комментария.'}</p>
                          <div className="summary-meta">
                            <span><Building2 size={14} /> Компания #{review.organizationId}</span>
                            <span><Truck size={14} /> {review.branchName}</span>
                            <span>{formatMoney(review.totalAmountMinor)}</span>
                            <span>{formatDateTime(review.updatedAt)}</span>
                          </div>
                          <div className="summary-meta">
                            <span>Клиент #{review.customerAccountId}</span>
                            <span>{review.deliveryAddress}</span>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      title="Отзывов пока нет"
                      description="У этого курьера еще нет завершенных заказов с клиентской оценкой."
                    />
                  )}
                </Panel>

                <Field
                  label="Причина блокировки"
                  hint="Причина уйдет в moderation endpoint блокировки курьера."
                >
                  <Textarea
                    placeholder="Например: систематические жалобы клиентов, грубое нарушение правил доставки, подтвержденный фрод."
                    value={blockReason}
                    onChange={(event) => setBlockReason(event.target.value)}
                  />
                </Field>

                <div className="button-row">
                  <Button
                    variant="danger"
                    disabled={
                      selectedCourier.status === 'BLOCKED' ||
                      !blockReason.trim() ||
                      blockMutation.isPending
                    }
                    onClick={() => blockMutation.mutate()}
                  >
                    <Ban size={16} />
                    {selectedCourier.status === 'BLOCKED'
                      ? 'Курьер уже заблокирован'
                      : blockMutation.isPending
                        ? 'Блокируем...'
                        : 'Заблокировать курьера'}
                  </Button>
                </div>
              </>
            ) : (
              <EmptyState
                title="Курьер не выбран"
                description="Выберите курьера слева, чтобы открыть статистику и отзывы."
              />
            )}
          </Panel>
        </section>
      </section>

      <section className="page-section">
        <div className="section-headline">
          <div>
            <div className="eyebrow">Organizations</div>
            <h3>Номенклатура торговых компаний</h3>
            <p>Просмотр каталога по организациям для модерации контента и проверки правил площадки.</p>
          </div>
        </div>

        <section className="workspace-grid workspace-grid-scrollable">
          <Panel className="list-panel list-panel-scrollable">
            <div className="section-title">
              <div>
                <h3>Торговые компании</h3>
                <p>{organizationSummaries.length} организаций доступны для просмотра.</p>
              </div>
            </div>

            <Field label="Поиск по компании">
              <div className="search-field">
                <Search size={16} />
                <Input
                  placeholder="ID, название или юр. лицо"
                  value={organizationSearch}
                  onChange={(event) => setOrganizationSearch(event.target.value)}
                />
              </div>
            </Field>

            <div className="list-scroll-area">
            {organizationSummaries.length ? (
              <div className="stack-list compact-list">
                {organizationSummaries.map((organization) => (
                  <button
                    key={organization.id}
                    className={
                      organization.id === selectedOrganizationId ? 'list-card active' : 'list-card'
                    }
                    type="button"
                    onClick={() =>
                      updateSearchParam(
                        searchParams,
                        setSearchParams,
                        'org',
                        String(organization.id),
                      )
                    }
                  >
                    <div className="summary-card-top">
                      <strong>{organization.name}</strong>
                      {organization.status ? (
                        <OrganizationStatusPill status={organization.status} />
                      ) : (
                        <Badge tone="neutral">Статус неизвестен</Badge>
                      )}
                    </div>
                    <p>{organization.legalName ?? 'Юридическое название недоступно'}</p>
                    <div className="summary-meta">
                      <span>{organization.fallbackProducts.length} позиций</span>
                      <span>{organization.merchantAdmins.length} админов</span>
                      <span>{organization.orderCount} заказов</span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState
                title="Компании не найдены"
                description="Смягчите поисковый запрос или проверьте доступность organization API."
              />
            )}
            </div>
          </Panel>

          <Panel className="detail-panel detail-panel-scrollable">
            {selectedOrganization ? (
              <>
                <div className="detail-header">
                  <div>
                    <div className="eyebrow">Компания #{selectedOrganization.id}</div>
                    <h2>{selectedOrganization.name}</h2>
                  </div>
                  {selectedOrganization.status ? (
                    <OrganizationStatusPill status={selectedOrganization.status} />
                  ) : (
                    <Badge tone="neutral">Только из moderation данных</Badge>
                  )}
                </div>

                <div className="support-meta">
                  <span>{selectedOrganization.legalName ?? 'Юридическое название не получено'}</span>
                  <span>{selectedOrganization.merchantAdmins.length} администраторов</span>
                  <span>{selectedOrganization.orderCount} заказов в системе</span>
                </div>

                <div className="stats-tiles">
                  <div className="stat-tile">
                    <span>Позиции</span>
                    <strong>{catalogProducts.length}</strong>
                  </div>
                  <div className="stat-tile">
                    <span>Активные</span>
                    <strong>{catalogProducts.filter((product) => product.status === 'ACTIVE').length}</strong>
                  </div>
                  <div className="stat-tile">
                    <span>Архив</span>
                    <strong>{catalogProducts.filter((product) => product.status === 'ARCHIVED').length}</strong>
                  </div>
                  <div className="stat-tile">
                    <span>Источник</span>
                    <strong>{catalogQuery.isSuccess ? 'API' : catalogQuery.isError ? 'Заказы' : 'Локально'}</strong>
                  </div>
                </div>

                <Panel className="nested-panel">
                  <div className="section-title">
                    <div>
                      <h3>Номенклатурные единицы</h3>
                      <p>
                        {catalogQuery.isSuccess
                          ? 'Каталог получен напрямую из API организаций.'
                          : catalogQuery.isError
                            ? 'Каталог API недоступен, показываем резервный список позиций из заказов.'
                            : 'До получения ответа показываем доступные позиции из заказов.'}
                      </p>
                    </div>
                  </div>

                  <Field label="Поиск по номенклатуре">
                    <div className="search-field">
                      <Search size={16} />
                      <Input
                        placeholder="ID товара или название"
                        value={productSearch}
                        onChange={(event) => setProductSearch(event.target.value)}
                      />
                    </div>
                  </Field>

                  {catalogQuery.isLoading && selectedOrganizationId ? (
                    <LoadingState
                      title="Загружаем каталог компании"
                      description="Сверяем номенклатурные единицы с organization API."
                    />
                  ) : visibleCatalogProducts.length ? (
                    <div className="item-list">
                      {visibleCatalogProducts.map((product) => (
                        <div key={product.id} className="item-row">
                          <div>
                            <strong>{product.name}</strong>
                            <p>
                              ID #{product.id} · {measureUnitLabels[product.measure]} · {formatMoney(product.priceMinor)}
                            </p>
                          </div>
                          <ProductStatusPill status={product.status} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      title="Номенклатура не найдена"
                      description="У выбранной компании пока нет позиций или ничего не подошло под фильтр."
                    />
                  )}
                </Panel>

                <Panel className="nested-panel">
                  <div className="section-title">
                    <div>
                      <h3>Администраторы компании</h3>
                      <p>Кому принадлежит организация в реестре пользовательских аккаунтов.</p>
                    </div>
                  </div>

                  {selectedOrganization.merchantAdmins.length ? (
                    <div className="stack-list">
                      {selectedOrganization.merchantAdmins.map((admin) => (
                        <div key={admin.id} className="summary-card">
                          <div className="summary-card-top">
                            <strong>{admin.fullName}</strong>
                            <AccountStatusPill status={admin.status} />
                          </div>
                          <p>{admin.email}</p>
                          <div className="summary-meta">
                            <span>ID #{admin.id}</span>
                            <span>Организация #{admin.organizationId}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      title="Администраторы не найдены"
                      description="В moderation API пока нет merchant-admin аккаунтов для этой компании."
                    />
                  )}
                </Panel>
              </>
            ) : (
              <EmptyState
                title="Компания не выбрана"
                description="Выберите организацию слева, чтобы открыть ее каталог и список администраторов."
              />
            )}
          </Panel>
        </section>
      </section>
    </div>
  )
}
