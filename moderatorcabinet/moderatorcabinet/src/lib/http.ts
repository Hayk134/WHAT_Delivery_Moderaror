import { API_BASE_URL } from './config'

export class ApiError extends Error {
  status: number
  payload: unknown

  constructor(message: string, status: number, payload: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.payload = payload
  }
}

function buildUrl(path: string) {
  return new URL(path.replace(/^\//, ''), API_BASE_URL).toString()
}

function getPayloadMessage(payload: unknown) {
  if (
    payload &&
    typeof payload === 'object' &&
    'message' in payload &&
    typeof payload.message === 'string'
  ) {
    return payload.message
  }

  if (typeof payload === 'string' && payload.trim()) {
    return payload
  }

  return 'Не удалось выполнить запрос.'
}

function safeParseJson(value: string) {
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  token?: string,
) {
  const headers = new Headers(init.headers)

  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(buildUrl(path), {
    ...init,
    headers,
  })

  const text = await response.text()
  const payload = text ? safeParseJson(text) : null

  if (!response.ok) {
    throw new ApiError(getPayloadMessage(payload), response.status, payload)
  }

  return payload as T
}
