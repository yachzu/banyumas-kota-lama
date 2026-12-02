import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LocateFixed, Search, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { usePOI, useRute } from '../api/hooks'
import { BottomNav } from '../components/BottomNav'
import { MapDrawer } from '../components/map/MapDrawer'
import { useGeolocation } from '../hooks/useGeolocation'
import { useI18n } from '../i18n'
import { distanceMeters } from '../utils/distance'

const CENTER: [number, number] = [-7.521, 109.2945]

export function MapPage() {
  const { t } = useI18n()
  const [searchParams] = useSearchParams()
  const geo = useGeolocation()
  const { data: poiData } = usePOI()
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [sheetMode, setSheetMode] = useState<'full' | 'peek'>('full')
  const [sheetClosing, setSheetClosing] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const markers = useRef<L.LayerGroup | null>(null)
  const routeLayer = useRef<L.Polyline | null>(null)

  const allPois = useMemo(() => poiData?.data || [], [poiData])
  const pois = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return allPois
    return allPois.filter((poi) => poi.nama.toLowerCase().includes(needle))
  }, [allPois, query])

  const queryIds = Array.from(
    new Set((searchParams.get('poi') || '').split(',').filter(Boolean)),
  )
  const routeIds = queryIds.length >= 2 ? queryIds : []
  const { data: routeData } = useRute(routeIds)

  const selectedPOI = useMemo(
    () => allPois.find((poi) => poi.identifier === selected) || null,
    [allPois, selected],
  )
  const distanceM =
    selectedPOI && geo.lat !== undefined && geo.lng !== undefined
      ? distanceMeters(selectedPOI.latitude, selectedPOI.longitude, geo.lat, geo.lng)
      : undefined

  const openSheet = (identifier: string) => {
    setSelected(identifier)
    setSheetMode('full')
    setSheetClosing(false)
  }
  const closeSheet = () => setSheetClosing(true)
  const finishClose = useCallback(() => {
    setSelected(null)
    setSheetClosing(false)
  }, [])

  useEffect(() => {
    if (!container.current || map.current) return
    const instance = L.map(container.current).setView(CENTER, 17)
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
    if (markers.current) markers.current.clearLayers()
    if (!markers.current) return
    for (const poi of pois) {
      const active = poi.identifier === selected
      const marker = L.marker([poi.latitude, poi.longitude], {
        icon: L.divIcon({
          className: '',
          html: `<span class="map-dot${active ? ' map-dot--active' : ''}"></span>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        }),
      }).bindPopup(poi.nama)
      marker.on('click', () => openSheet(poi.identifier))
      markers.current.addLayer(marker)
    }
  }, [pois, selected])

  useEffect(() => {
    if (!map.current || !routeData?.data) return
    if (routeLayer.current) routeLayer.current.remove()
    const points = routeData.data.geometry.coordinates.map(
      ([lng, lat]) => [lat, lng] as [number, number],
    )
    routeLayer.current = L.polyline(points, {
      color: '#CDB26A',
      weight: 4,
      className: 'animate-route-in',
    }).addTo(map.current)
    if (points.length > 1) {
      map.current.fitBounds(routeLayer.current.getBounds(), {
        paddingTopLeft: [24, 90],
        paddingBottomRight: [24, 114],
      })
    }
  }, [routeData])

  useEffect(() => {
    if (!searchOpen && !selected) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (searchOpen) setSearchOpen(false)
      else closeSheet()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [searchOpen, selected])

  const noMatches = query.trim().length > 0 && pois.length === 0

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface">
      <div className="relative min-h-0 flex-1">
        <div ref={container} className="absolute inset-0" />

        {(searchOpen || selected) && (
          <div data-testid="map-scrim" className="absolute inset-0 z-10" aria-hidden="true" onClick={() => {
            if (searchOpen) setSearchOpen(false)
            else closeSheet()
          }} />
        )}

        {searchOpen ? (
          <div className="animate-pill-in absolute inset-x-[15px] top-[15px] z-30 flex h-[50px] items-center gap-[10px] rounded-[16px] border border-line bg-surface px-[16px]">
            <Search size={20} strokeWidth={2} className="shrink-0 text-muted" aria-hidden="true" />
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label={t('map.search')}
              placeholder={t('map.search')}
              className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
            />
            <button
              type="button"
              aria-label={t('map.close')}
              onClick={() => {
                setSearchOpen(false)
                setQuery('')
              }}
              className="shrink-0 text-ink"
            >
              <X size={20} strokeWidth={1.67} aria-hidden="true" />
            </button>
          </div>
        ) : selected ? null : (
          <div className="absolute right-[15px] top-[15px] z-30 flex flex-col gap-[10px]">
            <button
              type="button"
              aria-label={t('map.search')}
              onClick={() => setSearchOpen(true)}
              className="animate-slide-in-right flex h-[50px] w-[50px] items-center justify-center rounded-pill border border-line bg-surface-raised"
            >
              <Search size={24} strokeWidth={2} className="text-muted" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={t('map.locate')}
              onClick={() => {}}
              className="animate-slide-in-right flex h-[50px] w-[50px] items-center justify-center rounded-pill border border-line bg-surface-raised"
            >
              <LocateFixed size={24} strokeWidth={2} className="text-muted" aria-hidden="true" />
            </button>
          </div>
        )}

        {noMatches && !selected && (
          <p className="absolute inset-x-[15px] top-[75px] z-20 rounded-[12px] border border-line bg-surface px-[15px] py-[10px] text-xs text-muted">
            {t('map.searchEmpty')}
          </p>
        )}

        {selectedPOI && (
          <MapDrawer
            poi={selectedPOI}
            distanceM={distanceM}
            mode={sheetMode}
            closing={sheetClosing}
            onExpand={() => setSheetMode('full')}
            onClose={closeSheet}
            onClosed={finishClose}
            onStartJourney={() => {}}
          />
        )}
      </div>
      <BottomNav />
    </div>
  )
}
