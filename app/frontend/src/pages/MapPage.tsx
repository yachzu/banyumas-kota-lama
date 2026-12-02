import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useSearchParams } from 'react-router-dom'
import { usePOI, useRute } from '../api/hooks'
import { BottomNav } from '../components/BottomNav'
import { useGeolocation } from '../hooks/useGeolocation'
import { useI18n } from '../i18n'
import { formatDistance, nearestPOIs } from '../utils/distance'

export function MapPage() {
  const { t } = useI18n()
  const [searchParams, setSearchParams] = useSearchParams()
  const geo = useGeolocation()
  const { data: poiData } = usePOI()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const markers = useRef<L.LayerGroup | null>(null)
  const routeLayer = useRef<L.Polyline | null>(null)

  const pois = useMemo(() => {
    const list = poiData?.data || []
    if (!query.trim()) return list
    const needle = query.trim().toLowerCase()
    return list.filter((poi) => poi.nama.toLowerCase().includes(needle))
  }, [poiData, query])

  const origin = useMemo(() => {
    if (geo.lat === undefined || geo.lng === undefined || !poiData?.data.length) return null
    return nearestPOIs(poiData.data, geo.lat, geo.lng)[0].identifier
  }, [geo.lat, geo.lng, poiData])

  // ponytail: route order comes from Home; the backend preserves that order.
  const queryIds = Array.from(
    new Set((searchParams.get('poi') || '').split(',').filter(Boolean)),
  )
  const routeIds =
    queryIds.length >= 2
      ? queryIds
      : origin && selected && origin !== selected
        ? [origin, selected]
        : []
  const { data: routeData } = useRute(routeIds)
  const routePOIs = queryIds
    .map((id) => poiData?.data.find((poi) => poi.identifier === id))
    .filter((poi): poi is NonNullable<typeof poi> => !!poi)

  useEffect(() => {
    if (!container.current || map.current) return
    const instance = L.map(container.current).setView([-7.521, 109.2945], 17)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(instance)
    markers.current = L.layerGroup().addTo(instance)
    map.current = instance
    return () => {
      instance.remove()
      map.current = null
    }
  }, [])

  useEffect(() => {
    if (!markers.current) return
    markers.current.clearLayers()
    for (const poi of pois) {
      const marker = L.marker([poi.latitude, poi.longitude]).bindPopup(poi.nama)
      marker.on('click', () => {
        setSelected(poi.identifier)
        if (queryIds.length >= 2) setSearchParams({})
      })
      markers.current.addLayer(marker)
    }
  }, [pois, queryIds.length, setSearchParams])

  useEffect(() => {
    if (!map.current || !routeData?.data) return
    if (routeLayer.current) routeLayer.current.remove()
    const points = routeData.data.geometry.coordinates.map(
      ([lng, lat]) => [lat, lng] as [number, number],
    )
    routeLayer.current = L.polyline(points, { color: '#CDB26A', weight: 4 }).addTo(map.current)
    if (points.length > 1) map.current.fitBounds(routeLayer.current.getBounds(), { padding: [24, 24] })
  }, [routeData])

  const selectedPOI = poiData?.data.find((poi) => poi.identifier === selected)

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface">
      <div className="mx-auto flex min-h-0 w-full max-w-[800px] flex-1 flex-col">
        <div className="shrink-0 px-4 pt-4">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('map.search')}
          className="w-full rounded-control border border-line bg-surface px-4 py-3 text-sm"
        />
      </div>

      <div ref={container} className="mx-4 mt-3 min-h-0 flex-1 rounded-card" />

      <div className="shrink-0 px-4 py-3">
        {selectedPOI || routePOIs.length ? (
          <div className="rounded-card border border-line bg-surface-raised p-4">
            <p className="font-heading text-sm font-semibold">
              {routePOIs.length ? routePOIs.map((poi) => poi.nama).join(' → ') : selectedPOI?.nama}
            </p>
            {routeData?.data ? (
              <div className="mt-2 flex justify-between text-xs text-muted">
                <span>{formatDistance(routeData.data.distance_m)}</span>
                <span>{Math.round(routeData.data.duration_s / 60)} min</span>
                {routeData.data.fallback && <span>{t('detail.estimated')}</span>}
              </div>
            ) : (
              <p className="mt-2 text-xs text-muted">{t('map.noRoute')}</p>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted">{t('map.noRoute')}</p>
        )}
      </div>
      </div>
      <BottomNav />
    </div>
  )
}
