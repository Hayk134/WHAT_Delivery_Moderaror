const rawApiBase = import.meta.env.VITE_API_BASE_URL?.trim() || 'http://100.73.27.125:8989'
const rawYandexMapsApiKey = import.meta.env.VITE_YANDEX_MAPS_API_KEY?.trim() || ''

export const API_BASE_URL = rawApiBase.endsWith('/')
  ? rawApiBase
  : `${rawApiBase}/`

export const YANDEX_MAPS_API_KEY =
  rawYandexMapsApiKey && rawYandexMapsApiKey !== 'your_yandex_maps_key_here'
    ? rawYandexMapsApiKey
    : ''

const wsUrl = new URL(API_BASE_URL)
wsUrl.protocol = wsUrl.protocol === 'https:' ? 'wss:' : 'ws:'
wsUrl.pathname = wsUrl.pathname.replace(/\/$/, '')

export const WS_BASE_URL = wsUrl.toString().replace(/\/$/, '')
