import { useEffect, useEffectEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { WS_BASE_URL } from './config'
import { useAuth } from './auth'
import type {
  OrderRealtimeEvent,
  OrderResponse,
  SupportChatRealtimeEvent,
  SupportChatResponse,
} from '../types/api'

function openRealtimeChannel<T>(
  path: string,
  token: string,
  onEvent: (event: T) => void,
) {
  const url = new URL(path.replace(/^\//, ''), `${WS_BASE_URL}/`)
  url.searchParams.set('access_token', token)

  const socket = new WebSocket(url.toString())

  socket.onmessage = (message) => {
    try {
      const payload = JSON.parse(message.data) as T
      onEvent(payload)
    } catch {
      // ignore non-json frames
    }
  }

  return () => {
    socket.close()
  }
}

export function useOrderRealtime(orderId?: number | null) {
  const { token } = useAuth()
  const queryClient = useQueryClient()

  const handleEvent = useEffectEvent((event: OrderRealtimeEvent) => {
    const updateOrder = (order: OrderResponse) => {
      if (order.id !== event.orderId) {
        return order
      }

      return {
        ...order,
        status: event.status ?? order.status,
        courierLatitude:
          event.courierLatitude === undefined
            ? order.courierLatitude
            : event.courierLatitude,
        courierLongitude:
          event.courierLongitude === undefined
            ? order.courierLongitude
            : event.courierLongitude,
        updatedAt: event.createdAt,
        history: event.status
          ? [
              ...order.history,
              {
                status: event.status,
                changedBy: 'Realtime stream',
                changedAt: event.createdAt,
                note: event.message ?? null,
              },
            ]
          : order.history,
      }
    }

    queryClient.setQueryData<OrderResponse[] | undefined>(['orders'], (current) =>
      current?.map(updateOrder),
    )
    queryClient.setQueryData<OrderResponse[] | undefined>(['low-rated-orders'], (current) =>
      current?.map(updateOrder),
    )
  })

  useEffect(() => {
    if (!orderId || !token) {
      return
    }

    return openRealtimeChannel<OrderRealtimeEvent>(
      `/ws/orders/${orderId}`,
      token,
      handleEvent,
    )
  }, [orderId, token])
}

export function useSupportChatRealtime(chatId?: number | null) {
  const { token } = useAuth()
  const queryClient = useQueryClient()

  const handleEvent = useEffectEvent((event: SupportChatRealtimeEvent) => {
    queryClient.setQueryData<SupportChatResponse | undefined>(
      ['support-chat', event.chatId],
      (current) => {
        if (!current) {
          return current
        }

        return mergeChatEvent(current, event)
      },
    )

    queryClient.setQueryData<SupportChatResponse[] | undefined>(
      ['support-chats'],
      (current) =>
        current?.map((chat) =>
          chat.id === event.chatId ? mergeChatEvent(chat, event) : chat,
        ),
    )
  })

  useEffect(() => {
    if (!chatId || !token) {
      return
    }

    return openRealtimeChannel<SupportChatRealtimeEvent>(
      `/ws/support/chats/${chatId}`,
      token,
      handleEvent,
    )
  }, [chatId, token])
}

function mergeChatEvent(
  chat: SupportChatResponse,
  event: SupportChatRealtimeEvent,
) {
  const nextMessages = event.message
    ? [...chat.messages, event.message].sort(
        (left, right) =>
          new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime(),
      )
    : chat.messages

  return {
    ...chat,
    status: event.status ?? chat.status,
    messages: nextMessages,
  }
}
