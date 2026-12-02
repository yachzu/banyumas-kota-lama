import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LocateFixed, MapPinOff, RouteOff, Search, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { usePOI, useRute } from '../api/hooks'
import { BottomNav } from '../components/BottomNav'
import { MapDrawer } from '../components/map/MapDrawer'
import { NotificationCard } from '../components/NotificationCard'
import { WarningModal } from '../components/map/WarningModal'
import { useGeolocation } from '../hooks/useGeolocation'
import { useI18n } from '../i18n'
import { distanceMeters, nearestPOIs } from '../utils/distance'

const CENTER: [number, number] = [-7.521, 109.2945]

const pinHtml = (active: boolean) => `<svg class="map-pin${active ? ' map-pin--active' : ''}" width="28" height="40" viewBox="0 0 28 40" aria-hidden="true"><path d="M14 1C6.8 1 1 6.8 1 14c0 9.6 13 25 13 25s13-15.4 13-25C27 6.8 21.2 1 14 1Z"/><circle cx="14" cy="14" r="4.5"/></svg>`

const userHtml = (heading?: number | null) => {
  const cone =
    heading === undefined || heading === null
      ? ''
      : `<span class="map-user__cone" style="transform: translate(-50%, -100%) rotate(${Math.round(heading)}deg)"></span>`
  return `<span class="map-user">${cone}<span class="map-user__dot"></span></span>`
}

export function MapPage() {
  const { t } = useI18n()
  const [searchParams] = useSearchParams()
  const geo = useGeolocation()
  const { data: poiData } = usePOI()
  // Dev-only preview: ?state=search|drawer|peek|notif|focused|routeoff
  const preview = searchParams.get('state')
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(preview === 'search')
  const [selected, setSelected] = useState<string | null>(null)
  const [previewDismissed, setPreviewDismissed] = useState(false)
  const [sheetMode, setSheetMode] = useState<'full' | 'peek'>('full')
  const [sheetClosing, setSheetClosing] = useState(false)
  const [started, setStarted] = useState(false)
  const [modal, setModal] = useState<'focused' | 'route' | null>(
    preview === 'focused' ? 'focused' : preview === 'routeoff' ? 'route' : null,
  )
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
  const origin = useMemo(() => {
    if (geo.lat === undefined || geo.lng === undefined) return undefined
    return nearestPOIs(allPois, geo.lat, geo.lng).find(
      (poi) => poi.identifier !== selected,
    )?.identifier
  }, [allPois, geo.lat, geo.lng, selected])
  const routeIds =
    queryIds.length >= 2
      ? queryIds
      : started && selected && origin
        ? [origin, selected]
        : []
  const { data: routeData } = useRute(routeIds)
  const routeKey = routeIds.join(',')

  const previewPoi =
    !previewDismissed && (preview === 'drawer' || preview === 'peek') ? allPois[0] : undefined
  const selectedPOI = useMemo(
    () => allPois.find((poi) => poi.identifier === selected) || previewPoi || null,
    [allPois, selected, previewPoi],
  )
  const drawerMode = preview === 'peek' && !selected ? 'peek' : sheetMode
  const distanceM =
    selectedPOI && geo.lat !== undefined && geo.lng !== undefined
      ? distanceMeters(selectedPOI.latitude, selectedPOI.longitude, geo.lat, geo.lng)
      : undefined

  const openSheet = (identifier: string) => {
    setSelected(identifier)
    setSheetMode('full')
    setSheetClosing(false)
    setStarted(false)
  }
  const closeSheet = () => setSheetClosing(true)
  const finishClose = useCallback(() => {
    setSelected(null)
    setSheetClosing(false)
    setStarted(false)
    setPreviewDismissed(true)
  }, [])
  const startJourney = () => {
    if (geo.error) {
      setModal('route')
      return
    }
    if (!origin) return
    setStarted(true)
    setSheetMode('peek')
  }
  const locate = () => {
    if (geo.lat === undefined || geo.lng === undefined) {
      setModal('focused')
      return
    }
    map.current?.flyTo([geo.lat, geo.lng], 17)
  }

  useEffect(() => {
    if (!container.current || map.current) return
    const instance = L.map(container.current, { zoomControl: false }).setView(CENTER, 17)
    instance.attributionControl?.setPrefix(false)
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
          className: 'map-pin-wrap',
          html: pinHtml(active),
          iconSize: [28, 40],
          iconAnchor: [14, 40],
          popupAnchor: [0, -40],
        }),
      }).bindPopup(poi.nama)
      marker.on('click', () => openSheet(poi.identifier))
      markers.current.addLayer(marker)
    }
  }, [pois, selected])

  useEffect(() => {
    if (!map.current) return
    if (routeLayer.current) {
      routeLayer.current.remove()
      routeLayer.current = null
    }
    if (!routeData?.data || routeKey.split(',').length < 2) return
    const points = routeData.data.geometry.coordinates.map(
      ([lng, lat]) => [lat, lng] as [number, number],
    )
    routeLayer.current = L.polyline(points, {
      color: '#CDB26A',
      weight: 4,
      className: 'animate-route-in',
    }).addTo(map.current)
    const corners: [number, number][] = [...points]
    if (geo.lat !== undefined && geo.lng !== undefined) corners.push([geo.lat, geo.lng])
    if (selectedPOI) corners.push([selectedPOI.latitude, selectedPOI.longitude])
    map.current.fitBounds(L.latLngBounds(corners), {
      paddingTopLeft: [24, 90],
      paddingBottomRight: [24, 114],
    })
  }, [routeData, routeKey, geo.lat, geo.lng, selectedPOI])

  useEffect(() => {
    if (!map.current || geo.lat === undefined || geo.lng === undefined) return
    const instance = map.current
    const layers: L.Layer[] = []
    if (geo.accuracy !== undefined && geo.accuracy < 50) {
      layers.push(
        L.circle([geo.lat, geo.lng], {
          radius: geo.accuracy,
          color: '#1F6F5C',
          weight: 1,
          opacity: 0.35,
          fillColor: '#1F6F5C',
          fillOpacity: 0.1,
        }).addTo(instance),
      )
    }
    layers.push(
      L.marker([geo.lat, geo.lng], {
        icon: L.divIcon({
          className: 'map-user-wrap',
          html: userHtml(geo.heading),
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        }),
        interactive: false,
        keyboard: false,
      }).addTo(instance),
    )
    return () => {
      for (const layer of layers) layer.remove()
    }
  }, [geo.lat, geo.lng, geo.accuracy, geo.heading])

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
              onClick={locate}
              className="animate-slide-in-right flex h-[50px] w-[50px] items-center justify-center rounded-pill border border-line bg-surface-raised"
            >
              <LocateFixed
                size={24}
                strokeWidth={2}
                className={`text-muted${geo.lat === undefined && !geo.error ? ' animate-locate-spin' : ''}`}
                aria-hidden="true"
              />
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
            mode={drawerMode}
            closing={sheetClosing}
            onExpand={() => setSheetMode('full')}
            onClose={closeSheet}
            onClosed={finishClose}
            onStartJourney={startJourney}
          />
        )}
      </div>

      {preview === 'notif' && (
        <NotificationCard
          text={t('map.notifEnter', { nama: allPois[0]?.nama || '' })}
        />
      )}
      {modal === 'focused' && (
        <WarningModal
          icon={MapPinOff}
          title={t('map.focusedLocationTitle')}
          body={t('map.focusedLocationBody')}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'route' && (
        <WarningModal
          icon={RouteOff}
          title={t('map.routeOffTitle')}
          body={t('map.routeOffBody')}
          onClose={() => setModal(null)}
        />
      )}
      <BottomNav />
    </div>
  )
}
