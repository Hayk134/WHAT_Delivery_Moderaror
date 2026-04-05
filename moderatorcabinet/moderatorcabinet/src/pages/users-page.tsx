import { startTransition, useDeferredValue, useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ban, Search } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { blockCourier, blockUser, listUsers } from '../lib/api'
import { useAuth } from '../lib/auth'
import { roleLabels } from '../lib/utils'
import { AccountStatusPill, RolePill } from '../components/status-pill'
import {
  Button,
  EmptyState,
  Field,
  Input,
  LoadingState,
  Panel,
  Textarea,
} from '../components/ui'
import type { AccountProfile, AccountRole, AccountStatus } from '../types/api'

const roleOptions: Array<{ value: 'ALL' | AccountRole; label: string }> = [
  { value: 'ALL', label: 'Все роли' },
  ...Object.entries(roleLabels).map(([value, label]) => ({
    value: value as AccountRole,
    label,
  })),
]

const statusOptions: Array<{ value: 'ALL' | AccountStatus; label: string }> = [
  { value: 'ALL', label: 'Все статусы' },
  { value: 'ACTIVE', label: 'Активные' },
  { value: 'BLOCKED', label: 'Заблокированные' },
]

export function UsersPage() {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<'ALL' | AccountRole>('ALL')
  const [statusFilter, setStatusFilter] = useState<'ALL' | AccountStatus>('ALL')
  const [reason, setReason] = useState('')
  const deferredSearch = useDeferredValue(search)
  const selectedUserId = Number(searchParams.get('user')) || null

  const usersQuery = useQuery({
    queryKey: ['users'],
    queryFn: () => listUsers(token!),
    enabled: Boolean(token),
  })

  const users = (usersQuery.data ?? [])
    .filter((user) => {
      if (roleFilter !== 'ALL' && user.role !== roleFilter) {
        return false
      }

      if (statusFilter !== 'ALL' && user.status !== statusFilter) {
        return false
      }

      if (!deferredSearch.trim()) {
        return true
      }

      const haystack = `${user.id} ${user.email} ${user.fullName}`.toLowerCase()
      return haystack.includes(deferredSearch.toLowerCase())
    })
    .sort((left, right) => left.fullName.localeCompare(right.fullName, 'ru'))

  useEffect(() => {
    if (!users.length || selectedUserId) {
      return
    }

    startTransition(() => {
      setSearchParams({ user: String(users[0].id) }, { replace: true })
    })
  }, [users, selectedUserId, setSearchParams])

  const selectedUser =
    users.find((user) => user.id === selectedUserId) ??
    (usersQuery.data ?? []).find((user) => user.id === selectedUserId) ??
    null

  const blockMutation = useMutation({
    mutationFn: async () => {
      if (!selectedUser) {
        throw new Error('Сначала выберите аккаунт.')
      }

      if (selectedUser.role === 'COURIER') {
        return blockCourier(token!, selectedUser.id, reason.trim())
      }

      return blockUser(token!, selectedUser.id, reason.trim())
    },
    onSuccess: (account) => {
      queryClient.setQueryData<AccountProfile[] | undefined>(['users'], (current) =>
        current?.map((user) => (user.id === account.id ? account : user)),
      )
      setReason('')
      toast.success(`Аккаунт #${account.id} заблокирован`)
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : 'Не удалось заблокировать аккаунт.')
    },
  })

  return (
    <div className="page-content">
      <section className="page-header">
        <div>
          <div className="eyebrow">Accounts registry</div>
          <h2>Пользователи, курьеры и торговые аккаунты</h2>
          <p>Просмотр полного списка профилей и ручная блокировка по причине.</p>
        </div>
      </section>

      <section className="workspace-grid workspace-grid-scrollable">
        <Panel className="list-panel list-panel-scrollable">
          <div className="section-title">
            <div>
              <h3>Реестр аккаунтов</h3>
              <p>{users.length} записей по активным фильтрам.</p>
            </div>
          </div>

          <Field label="Поиск">
            <div className="search-field">
              <Search size={16} />
              <Input
                placeholder="ID, email или имя"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </Field>

          <div className="columns-2">
            <Field label="Роль">
              <select
                className="select"
                value={roleFilter}
                onChange={(event) => setRoleFilter(event.target.value as 'ALL' | AccountRole)}
              >
                {roleOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Статус">
              <select
                className="select"
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as 'ALL' | AccountStatus)
                }
              >
                {statusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="list-scroll-area">
            {usersQuery.isLoading ? (
              <LoadingState
                title="Подгружаем аккаунты"
                description="Получаем полный список пользователей moderation API."
              />
            ) : users.length ? (
              <div className="stack-list compact-list">
                {users.map((user) => (
                  <button
                    key={user.id}
                    className={user.id === selectedUserId ? 'list-card active' : 'list-card'}
                    type="button"
                    onClick={() => setSearchParams({ user: String(user.id) })}
                  >
                    <div className="summary-card-top">
                      <strong>{user.fullName}</strong>
                      <AccountStatusPill status={user.status} />
                    </div>
                    <p>{user.email}</p>
                    <div className="summary-meta">
                      <RolePill role={user.role} />
                      <span>ID #{user.id}</span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState
                title="Совпадений нет"
                description="Попробуйте смягчить фильтры или поисковый запрос."
              />
            )}
          </div>
        </Panel>

        <Panel className="detail-panel">
          {usersQuery.isLoading ? (
            <LoadingState
              title="Открываем профиль"
              description="Детали аккаунта появятся после загрузки списка."
            />
          ) : selectedUser ? (
            <>
              <div className="detail-header">
                <div>
                  <div className="eyebrow">Аккаунт #{selectedUser.id}</div>
                  <h2>{selectedUser.fullName}</h2>
                </div>
                <AccountStatusPill status={selectedUser.status} />
              </div>

              <div className="support-meta">
                <RolePill role={selectedUser.role} />
                <span>{selectedUser.email}</span>
                <span>
                  Организация {selectedUser.organizationId ? `#${selectedUser.organizationId}` : 'не указана'}
                </span>
              </div>

              <Panel className="nested-panel">
                <div className="section-title">
                  <div>
                    <h3>Карточка профиля</h3>
                    <p>Минимальный набор данных из moderation API.</p>
                  </div>
                </div>
                <dl className="meta-list">
                  <div>
                    <dt>ID</dt>
                    <dd>{selectedUser.id}</dd>
                  </div>
                  <div>
                    <dt>Роль</dt>
                    <dd>{roleLabels[selectedUser.role]}</dd>
                  </div>
                  <div>
                    <dt>Email</dt>
                    <dd>{selectedUser.email}</dd>
                  </div>
                  <div>
                    <dt>Статус</dt>
                    <dd>{selectedUser.status === 'ACTIVE' ? 'Активен' : 'Заблокирован'}</dd>
                  </div>
                </dl>
              </Panel>

              <Field
                label="Причина блокировки"
                hint="Для курьера используется отдельный moderation endpoint."
              >
                <Textarea
                  placeholder="Например: подтвержденное мошенничество, злоупотребление сервисом, нарушение правил доставки."
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </Field>

              <div className="button-row">
                <Button
                  variant="danger"
                  disabled={
                    selectedUser.status === 'BLOCKED' ||
                    !reason.trim() ||
                    blockMutation.isPending
                  }
                  onClick={() => blockMutation.mutate()}
                >
                  <Ban size={16} />
                  {selectedUser.status === 'BLOCKED'
                    ? 'Аккаунт уже заблокирован'
                    : blockMutation.isPending
                      ? 'Блокируем...'
                      : 'Заблокировать'}
                </Button>
              </div>
            </>
          ) : (
            <EmptyState
              title="Аккаунт не выбран"
              description="Откройте пользователя слева, чтобы посмотреть профиль и выполнить модерацию."
            />
          )}
        </Panel>
      </section>
    </div>
  )
}
