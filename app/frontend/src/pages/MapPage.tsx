import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LocateFixed, MapPinOff, RouteArrowRight, RouteOff, Search, Timer, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { usePOI, useRute } from '../api/hooks'
import { BottomNav } from '../components/BottomNav'
import { MapDrawer } from '../components/map/MapDrawer'
import { NotificationCard } from '../components/NotificationCard'
import { WarningModal } from '../components/map/WarningModal'
import { useGeolocation } from '../hooks/useGeolocation'
import { useI18n } from '../i18n'
import { distanceMeters, formatDistance, nearestPOIs } from '../utils/distance'

const CENTER: [number, number] = [-7.521, 109.2945]
const PILL_EXIT_MS = 160

const pinHtml = (active: boolean) =>
  `<svg class="map-pin${active ? ' map-pin--active' : ''}" width="28" height="40" viewBox="0 0 28 40" aria-hidden="true"><path d="M14 1C6.8 1 1 6.8 1 14c0 9.6 13 25 13 25s13-15.4 13-25C27 6.8 21.2 1 14 1Z"/><circle cx="14" cy="14" r="4.5"/></svg>`

const userHtml = (heading?: number | null) => {
  const cone =
    heading === undefined || heading === null
      ? ''
      : `<span class="map-user__cone" style="transform: translate(-50%, -100%) rotate(${Math.round(heading)}deg)"></span>`
  return `<span class="map-user">${cone}<span class="map-user__dot"></span></span>`
}

type SearchPhase = 'closed' | 'open' | 'closing'

export function MapPage() {
  const { t } = useI18n()
  const [searchParams, setSearchParams] = useSearchParams()
  const geo = useGeolocation()
  const { data: poiData } = usePOI()
  // Dev-only preview: ?state=search|drawer|peek|notif|focused|routeoff
  const preview = import.meta.env.DEV ? searchParams.get('state') : null
  const [query, setQuery] = useState('')
  const [searchPhase, setSearchPhase] = useState<SearchPhase>(preview === 'search' ? 'open' : 'closed')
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
  const fittedRoute = useRef('')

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
  const locating = geo.lat === undefined && !geo.error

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

  const urlRoutePOIs = queryIds
    .map((identifier) => allPois.find((poi) => poi.identifier === identifier))
    .filter((poi): poi is NonNullable<typeof poi> => Boolean(poi))

  const latestGeo = useRef(geo)
  const latestSelected = useRef(selectedPOI)
  useEffect(() => {
    latestGeo.current = geo
    latestSelected.current = selectedPOI
  }, [geo, selectedPOI])

  const openSearch = () => setSearchPhase('open')
  const closeSearch = useCallback(() => {
    setQuery('')
    setSearchPhase((phase) => (phase === 'open' ? 'closing' : phase))
  }, [])

  const openSheet = useCallback(
    (identifier: string) => {
      setSelected(identifier)
      setSheetMode('full')
      setSheetClosing(false)
      setStarted(false)
      if (queryIds.length >= 2) setSearchParams({})
    },
    [queryIds.length, setSearchParams],
  )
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
      if (geo.error) setModal('focused')
      return
    }
    map.current?.flyTo([geo.lat, geo.lng], 17)
  }

  useEffect(() => {
    if (searchPhase !== 'closing') return
    const timer = setTimeout(() => setSearchPhase('closed'), PILL_EXIT_MS)
    return () => clearTimeout(timer)
  }, [searchPhase])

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
  }, [pois, selected, openSheet])

  // Draw the polyline only when the route itself changes; GPS ticks must not
  // redraw or refit an active route.
  useEffect(() => {
    if (!map.current) return
    if (routeLayer.current) {
      routeLayer.current.remove()
      routeLayer.current = null
    }
    if (!routeData?.data || routeKey.split(',').length < 2) {
      fittedRoute.current = ''
      return
    }
    const points = routeData.data.geometry.coordinates.map(
      ([lng, lat]) => [lat, lng] as [number, number],
    )
    routeLayer.current = L.polyline(points, {
      color: '#CDB26A',
      weight: 4,
      className: 'animate-route-in',
    }).addTo(map.current)
  }, [routeData, routeKey])

  // Fit once per route so panning/zooming stays with the user afterwards.
  useEffect(() => {
    if (!map.current || !routeData?.data || routeKey.split(',').length < 2) return
    if (fittedRoute.current === routeKey) return
    fittedRoute.current = routeKey
    const points = routeData.data.geometry.coordinates.map(
      ([lng, lat]) => [lat, lng] as [number, number],
    )
    const corners: [number, number][] = [...points]
    const { lat, lng } = latestGeo.current
    if (lat !== undefined && lng !== undefined) corners.push([lat, lng])
    const poi = latestSelected.current
    if (poi) corners.push([poi.latitude, poi.longitude])
    map.current.fitBounds(L.latLngBounds(corners), {
      paddingTopLeft: [24, 90],
      paddingBottomRight: [24, 114],
    })
  }, [routeData, routeKey])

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

  // Escape closes the topmost layer only.
  useEffect(() => {
    if (!modal && searchPhase === 'closed' && !selected) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (modal) setModal(null)
      else if (searchPhase !== 'closed') closeSearch()
      else closeSheet()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal, searchPhase, selected, closeSearch])

  const noMatches = query.trim().length > 0 && pois.length === 0
  const searchVisible = searchPhase !== 'closed'

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface">
      <div className="relative min-h-0 flex-1">
        <div ref={container} className="absolute inset-0 isolate" />

        {(searchPhase !== 'closed' || selected) && (
          <div
            data-testid="map-scrim"
            className="absolute inset-0 z-10"
            aria-hidden="true"
            onClick={() => {
              if (searchPhase !== 'closed') closeSearch()
              else closeSheet()
            }}
          />
        )}

        {searchVisible ? (
          <div
            role="search"
            className={`absolute inset-x-[15px] top-[15px] z-30 flex h-[50px] items-center gap-[10px] rounded-[16px] border border-line bg-surface px-[16px] ${
              searchPhase === 'closing'
                ? 'animate-pill-out pointer-events-none'
                : 'animate-pill-in'
            }`}
          >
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
              onClick={closeSearch}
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
              onClick={openSearch}
              className="animate-slide-in-right flex h-[50px] w-[50px] items-center justify-center rounded-pill border border-line bg-surface-raised"
            >
              <Search size={24} strokeWidth={2} className="text-muted" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={t('map.locate')}
              onClick={locate}
              style={{ animationDelay: '30ms' }}
              className="animate-slide-in-right flex h-[50px] w-[50px] items-center justify-center rounded-pill border border-line bg-surface-raised"
            >
              <LocateFixed
                size={24}
                strokeWidth={2}
                className={`text-muted${locating ? ' animate-locate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        )}

        {noMatches && searchVisible && (
          <p className="absolute inset-x-[15px] top-[75px] z-20 rounded-[12px] border border-line bg-surface px-[15px] py-[10px] text-xs text-muted">
            {t('map.searchEmpty')}
          </p>
        )}

        {urlRoutePOIs.length >= 2 && (
          <div className="absolute inset-x-[15px] bottom-[15px] z-20 flex items-center gap-[10px] rounded-card border border-line bg-surface p-[10px]">
            <div className="min-w-0 flex-1">
              <p className="truncate font-heading text-sm font-semibold text-ink">
                {urlRoutePOIs.map((poi) => poi.nama).join(' → ')}
              </p>
              {routeData?.data && (
                <div className="mt-[5px] flex items-center gap-[10px] font-heading text-xs font-medium text-muted">
                  <span className="flex items-center gap-[5px]">
                    <RouteArrowRight size={16} aria-hidden="true" />
                    {formatDistance(routeData.data.distance_m)}
                  </span>
                  <span className="flex items-center gap-[5px]">
                    <Timer size={16} aria-hidden="true" />
                    {Math.round(routeData.data.duration_s / 60)} min
                  </span>
                </div>
              )}
            </div>
            <button
              type="button"
              aria-label={t('map.closeRoute')}
              onClick={() => setSearchParams({})}
              className="shrink-0 text-ink"
            >
              <X size={20} strokeWidth={1.67} aria-hidden="true" />
            </button>
          </div>
        )}

        {selectedPOI && (
          <MapDrawer
            poi={selectedPOI}
            distanceM={distanceM}
            mode={drawerMode}
            closing={sheetClosing}
            journeyDisabled={locating}
            onExpand={() => setSheetMode('full')}
            onClose={closeSheet}
            onClosed={finishClose}
            onStartJourney={startJourney}
          />
        )}
      </div>

      {preview === 'notif' && allPois[0] && (
        <NotificationCard text={t('map.notifEnter', { nama: allPois[0].nama })} />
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
