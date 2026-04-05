import { useEffect, useRef, useState } from 'react'
import { Panel } from './ui'
import { YANDEX_MAPS_API_KEY } from '../lib/config'
import type { OrderResponse } from '../types/api'

type Coordinates = [number, number]

interface YMapsPlacemarkOptions {
  preset?: string
  iconColor?: string
}

interface YMapsGeoObjectCollection {
  add: (object: unknown) => void
  removeAll: () => void
}

interface YMapsMapInstance {
  destroy: () => void
  container: {
    fitToViewport: () => void
  }
  geoObjects: YMapsGeoObjectCollection
  setBounds: (
    bounds: [Coordinates, Coordinates],
    options?: Record<string, unknown>,
  ) => void
}

interface YMapsApi {
  ready: (callback: () => void) => void
  Map: new (
    element: HTMLElement,
    state: Record<string, unknown>,
    options?: Record<string, unknown>,
  ) => YMapsMapInstance
  Placemark: new (
    coordinates: Coordinates,
    properties?: Record<string, unknown>,
    options?: YMapsPlacemarkOptions,
  ) => unknown
  Polyline: new (
    coordinates: Coordinates[],
    properties?: Record<string, unknown>,
    options?: Record<string, unknown>,
  ) => unknown
}

declare global {
  interface Window {
    ymaps?: YMapsApi
    __ymapsLoaderPromise?: Promise<YMapsApi>
  }
}

function hasUsableApiKey() {
  return Boolean(YANDEX_MAPS_API_KEY)
}

function loadYandexMaps() {
  if (!hasUsableApiKey()) {
    return Promise.reject(
      new Error('Добавьте корректный ключ VITE_YANDEX_MAPS_API_KEY в .env'),
    )
  }

  if (window.ymaps) {
    return new Promise<YMapsApi>((resolve) => {
      window.ymaps!.ready(() => resolve(window.ymaps as YMapsApi))
    })
  }

  if (!window.__ymapsLoaderPromise) {
    window.__ymapsLoaderPromise = new Promise<YMapsApi>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = `https://api-maps.yandex.ru/2.1/?apikey=${YANDEX_MAPS_API_KEY}&lang=ru_RU`
      script.async = true

      script.onload = () => {
        if (!window.ymaps) {
          reject(new Error('Yandex Maps API не инициализировался'))
          return
        }

        window.ymaps.ready(() => resolve(window.ymaps as YMapsApi))
      }

      script.onerror = () => {
        reject(new Error('Не удалось загрузить скрипт Yandex Maps API'))
      }

      document.head.appendChild(script)
    })
  }

  return window.__ymapsLoaderPromise
}

function computeBounds(points: Coordinates[]) {
  const latitudes = points.map(([latitude]) => latitude)
  const longitudes = points.map(([, longitude]) => longitude)

  let minLatitude = Math.min(...latitudes)
  let maxLatitude = Math.max(...latitudes)
  let minLongitude = Math.min(...longitudes)
  let maxLongitude = Math.max(...longitudes)

  if (minLatitude === maxLatitude) {
    minLatitude -= 0.01
    maxLatitude += 0.01
  }

  if (minLongitude === maxLongitude) {
    minLongitude -= 0.01
    maxLongitude += 0.01
  }

  return [
    [minLatitude, minLongitude],
    [maxLatitude, maxLongitude],
  ] as [Coordinates, Coordinates]
}

function getCenter(points: Coordinates[]): Coordinates {
  const total = points.reduce(
    (accumulator, [latitude, longitude]) => [
      accumulator[0] + latitude,
      accumulator[1] + longitude,
    ],
    [0, 0] as Coordinates,
  )

  return [total[0] / points.length, total[1] / points.length]
}

export function MapPanel({ order }: { order: OrderResponse }) {
  const mapRootRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<YMapsMapInstance | null>(null)
  const [mapError, setMapError] = useState<string | null>(null)

  useEffect(() => {
    const root = mapRootRef.current

    if (!root) {
      return
    }

    if (!hasUsableApiKey()) {
      setMapError('Добавьте ключ VITE_YANDEX_MAPS_API_KEY в .env, чтобы включить Яндекс.Карту.')
      return
    }

    const branchPoint: Coordinates = [order.branchLatitude, order.branchLongitude]
    const deliveryPoint: Coordinates = [order.deliveryLatitude, order.deliveryLongitude]
    const courierPoint =
      order.courierLatitude != null && order.courierLongitude != null
        ? ([order.courierLatitude, order.courierLongitude] as Coordinates)
        : null

    const points = courierPoint
      ? [branchPoint, courierPoint, deliveryPoint]
      : [branchPoint, deliveryPoint]

    let cancelled = false
    setMapError(null)

    void loadYandexMaps()
      .then((ymaps) => {
        if (cancelled || !mapRootRef.current) {
          return
        }

        if (!mapRef.current) {
          mapRef.current = new ymaps.Map(
            mapRootRef.current,
            {
              center: getCenter(points),
              zoom: 12,
              controls: ['zoomControl', 'fullscreenControl'],
            },
            {
              suppressMapOpenBlock: true,
            },
          )
        }

        const map = mapRef.current
        map.geoObjects.removeAll()

        map.geoObjects.add(
          new ymaps.Polyline(points, {}, {
            strokeColor: '#d6a514',
            strokeWidth: 5,
            strokeOpacity: 0.9,
          }),
        )

        map.geoObjects.add(
          new ymaps.Placemark(
            branchPoint,
            {
              iconCaption: 'Магазин',
              balloonContent: order.branchName,
              hintContent: order.branchAddress,
            },
            {
              preset: 'islands#yellowCircleDotIconWithCaption',
            },
          ),
        )

        map.geoObjects.add(
          new ymaps.Placemark(
            deliveryPoint,
            {
              iconCaption: 'Доставка',
              balloonContent: order.deliveryAddress,
              hintContent: `Клиент #${order.customerAccountId}`,
            },
            {
              preset: 'islands#redCircleDotIconWithCaption',
            },
          ),
        )

        if (courierPoint) {
          map.geoObjects.add(
            new ymaps.Placemark(
              courierPoint,
              {
                iconCaption: 'Курьер',
                balloonContent: order.courier?.courierName ?? 'Назначенный курьер',
                hintContent: 'Текущая позиция курьера',
              },
              {
                preset: 'islands#blueCircleDotIconWithCaption',
              },
            ),
          )
        }

        map.setBounds(computeBounds(points), {
          checkZoomRange: true,
          zoomMargin: 32,
          duration: 250,
        })

        requestAnimationFrame(() => {
          map.container.fitToViewport()
        })
      })
      .catch((error) => {
        if (!cancelled) {
          setMapError(
            error instanceof Error
              ? error.message
              : 'Не удалось загрузить Яндекс.Карту.',
          )
        }
      })

    return () => {
      cancelled = true
    }
  }, [
    order.branchAddress,
    order.branchLatitude,
    order.branchLongitude,
    order.branchName,
    order.courier?.courierName,
    order.courierLatitude,
    order.courierLongitude,
    order.customerAccountId,
    order.deliveryAddress,
    order.deliveryLatitude,
    order.deliveryLongitude,
  ])

  useEffect(() => {
    return () => {
      mapRef.current?.destroy()
      mapRef.current = null
    }
  }, [])

  return (
    <Panel className="map-panel">
      <div className="section-title">
        <div>
          <h3>Карта заказа</h3>
          <p>Магазин, точка доставки и текущая позиция курьера, если она уже передана в систему.</p>
        </div>
      </div>
      <div className="map-surface">
        {mapError ? (
          <div className="map-fallback">{mapError}</div>
        ) : (
          <div ref={mapRootRef} className="ymap-root" />
        )}
      </div>
      <div className="legend-row">
        <span><i className="legend-dot legend-branch" /> Магазин</span>
        <span><i className="legend-dot legend-delivery" /> Доставка</span>
        <span><i className="legend-dot legend-courier" /> Курьер</span>
      </div>
    </Panel>
  )
}
