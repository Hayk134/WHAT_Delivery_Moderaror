import { startTransition, useDeferredValue, useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search, Send, ShieldCheck } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  closeSupportChat,
  getSupportChat,
  listSupportChats,
  sendSupportMessage,
} from '../lib/api'
import { useAuth } from '../lib/auth'
import { useSupportChatRealtime } from '../lib/realtime'
import { formatDateTime, formatTimeAgo } from '../lib/utils'
import { ChatStatusPill, RolePill } from '../components/status-pill'
import {
  Button,
  EmptyState,
  Field,
  Input,
  LoadingState,
  Panel,
  Textarea,
} from '../components/ui'
import type { SupportChatResponse } from '../types/api'

function upsertChat(
  collection: SupportChatResponse[] | undefined,
  nextChat: SupportChatResponse,
) {
  if (!collection) {
    return [nextChat]
  }

  const existing = collection.some((chat) => chat.id === nextChat.id)

  if (!existing) {
    return [nextChat, ...collection]
  }

  return collection.map((chat) => (chat.id === nextChat.id ? nextChat : chat))
}

export function SupportPage() {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [reply, setReply] = useState('')
  const deferredSearch = useDeferredValue(search)
  const selectedChatId = Number(searchParams.get('chat')) || null

  const chatsQuery = useQuery({
    queryKey: ['support-chats'],
    queryFn: () => listSupportChats(token!),
    enabled: Boolean(token),
  })

  const filteredChats = (chatsQuery.data ?? [])
    .filter((chat) => {
      if (!deferredSearch.trim()) {
        return true
      }

      const lastText = chat.messages.at(-1)?.text ?? ''
      const haystack = `${chat.id} ${chat.customerAccountId} ${chat.orderId ?? ''} ${lastText}`.toLowerCase()
      return haystack.includes(deferredSearch.toLowerCase())
    })
    .sort((left, right) => {
      const leftTime = left.messages.at(-1)?.createdAt ?? left.createdAt
      const rightTime = right.messages.at(-1)?.createdAt ?? right.createdAt
      return new Date(rightTime).getTime() - new Date(leftTime).getTime()
    })

  useEffect(() => {
    if (!filteredChats.length || selectedChatId) {
      return
    }

    startTransition(() => {
      setSearchParams({ chat: String(filteredChats[0].id) }, { replace: true })
    })
  }, [filteredChats, selectedChatId, setSearchParams])

  const selectedChatQuery = useQuery({
    queryKey: ['support-chat', selectedChatId],
    queryFn: () => getSupportChat(token!, selectedChatId!),
    enabled: Boolean(token && selectedChatId),
  })

  useSupportChatRealtime(selectedChatId)

  const sendMutation = useMutation({
    mutationFn: () => sendSupportMessage(token!, selectedChatId!, reply.trim()),
    onSuccess: (chat) => {
      queryClient.setQueryData(['support-chat', chat.id], chat)
      queryClient.setQueryData<SupportChatResponse[] | undefined>(
        ['support-chats'],
        (current) => upsertChat(current, chat),
      )
      setReply('')
      toast.success('Ответ отправлен')
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : 'Не удалось отправить сообщение.')
    },
  })

  const closeMutation = useMutation({
    mutationFn: () => closeSupportChat(token!, selectedChatId!),
    onSuccess: (chat) => {
      queryClient.setQueryData(['support-chat', chat.id], chat)
      queryClient.setQueryData<SupportChatResponse[] | undefined>(
        ['support-chats'],
        (current) => upsertChat(current, chat),
      )
      toast.success('Чат закрыт')
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : 'Не удалось закрыть чат.')
    },
  })

  const selectedChat = selectedChatQuery.data ?? null

  return (
    <div className="page-content">
      <section className="page-header">
        <div>
          <div className="eyebrow">Support center</div>
          <h2>Чаты поддержки пользователей</h2>
          <p>Открывайте диалог, отвечайте в реальном времени и закрывайте обращения после решения.</p>
        </div>
      </section>

      <section className="workspace-grid workspace-grid-scrollable">
        <Panel className="list-panel list-panel-scrollable">
          <div className="section-title">
            <div>
              <h3>Очередь обращений</h3>
              <p>{filteredChats.length} чатов доступны модератору.</p>
            </div>
          </div>

          <Field label="Поиск по чату">
            <div className="search-field">
              <Search size={16} />
              <Input
                placeholder="ID чата, клиента, заказа или фрагмент сообщения"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </Field>

          <div className="list-scroll-area">
            {chatsQuery.isLoading ? (
              <LoadingState
                title="Подгружаем чат-центр"
                description="Собираем историю обращений пользователей."
              />
            ) : filteredChats.length ? (
              <div className="stack-list compact-list">
                {filteredChats.map((chat) => {
                  const lastMessage = chat.messages.at(-1)
                  const isActive = chat.id === selectedChatId

                  return (
                    <button
                      key={chat.id}
                      className={isActive ? 'list-card active' : 'list-card'}
                      type="button"
                      onClick={() => setSearchParams({ chat: String(chat.id) })}
                    >
                      <div className="summary-card-top">
                        <strong>Чат #{chat.id}</strong>
                        <ChatStatusPill status={chat.status} />
                      </div>
                      <p>{lastMessage?.text ?? 'Ожидает первого сообщения'}</p>
                      <div className="summary-meta">
                        <span>Клиент #{chat.customerAccountId}</span>
                        <span>{formatTimeAgo(lastMessage?.createdAt ?? chat.createdAt)}</span>
                      </div>
                    </button>
                  )
                })}
              </div>
            ) : (
              <EmptyState
                title="Ничего не найдено"
                description="Измените поисковый запрос или дождитесь новых обращений."
              />
            )}
          </div>
        </Panel>

        <Panel className="detail-panel">
          {selectedChatQuery.isLoading ? (
            <LoadingState
              title="Открываем диалог"
              description="Подтягиваем сообщения выбранного чата."
            />
          ) : selectedChat ? (
            <>
              <div className="detail-header">
                <div>
                  <div className="eyebrow">Чат #{selectedChat.id}</div>
                  <h2>Диалог поддержки</h2>
                </div>
                <ChatStatusPill status={selectedChat.status} />
              </div>

              <div className="support-meta">
                <span>Клиент #{selectedChat.customerAccountId}</span>
                <span>Заказ {selectedChat.orderId ? `#${selectedChat.orderId}` : 'не привязан'}</span>
                <span>Создан {formatDateTime(selectedChat.createdAt)}</span>
              </div>

              <div className="chat-thread">
                {selectedChat.messages.map((message) => {
                  const mine = message.senderRole === 'MODERATOR'

                  return (
                    <div
                      key={message.id}
                      className={mine ? 'chat-bubble mine' : 'chat-bubble'}
                    >
                      <div className="bubble-header">
                        <RolePill role={message.senderRole} />
                        <span>{formatDateTime(message.createdAt)}</span>
                      </div>
                      <p>{message.text}</p>
                    </div>
                  )
                })}
              </div>

              <Field label="Ответ модератора">
                <Textarea
                  placeholder="Напишите решение, уточнение или подтверждение обработки."
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                />
              </Field>

              <div className="button-row support-actions">
                <Button
                  disabled={!reply.trim() || sendMutation.isPending || selectedChat.status === 'CLOSED'}
                  onClick={() => sendMutation.mutate()}
                >
                  <Send size={16} />
                  {sendMutation.isPending ? 'Отправляем...' : 'Отправить ответ'}
                </Button>
                <Button
                  variant="secondary"
                  disabled={closeMutation.isPending || selectedChat.status === 'CLOSED'}
                  onClick={() => closeMutation.mutate()}
                >
                  <ShieldCheck size={16} />
                  {selectedChat.status === 'CLOSED'
                    ? 'Чат уже закрыт'
                    : closeMutation.isPending
                      ? 'Закрываем...'
                      : 'Закрыть сообщение'}
                </Button>
              </div>
            </>
          ) : (
            <EmptyState
              title="Чат не выбран"
              description="Выберите диалог слева, чтобы открыть переписку и подключить realtime."
            />
          )}
        </Panel>
      </section>
    </div>
  )
}
