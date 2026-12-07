import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LocateFixed, MapPinOff, RouteOff, Search, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { errorKind } from '../api/errors'
import { usePOI, useRute, useWalkMatrix } from '../api/hooks'
import type { POI } from '../api/types'
import { BottomNav } from '../components/BottomNav'
import { ErrorCard } from '../components/ErrorCard'
import { MapDrawer, type RouteStatus } from '../components/map/MapDrawer'
import { PIN_RED, pinHtml } from '../components/map/marker'
import { RouteBar } from '../components/map/RouteBar'
import { NotificationCard } from '../components/NotificationCard'
import { WarningModal } from '../components/map/WarningModal'
import { useGeolocation } from '../hooks/useGeolocation'
import { useVisited } from '../hooks/useVisited'
import { useI18n } from '../i18n'
import { distanceMeters, nearestPOIs, WALKING_MPS } from '../utils/distance'
import { recommendedFromOrdered } from '../utils/home'
import { kategoriName } from '../utils/kategori'
import { siteName } from '../utils/siteName'
import { itineraryFromMatrix } from '../utils/routeMatrix'
import { remainingDistancesToStops, remainingFromStopDistances } from '../utils/routeProgress'

// Fallback only; once POIs load the map centres on their centroid.
const CENTER: [number, number] = [-7.51358, 109.29392]
const DEFAULT_ZOOM = 16
const PILL_EXIT_MS = 160
const FITTED_KEY = 'map-fitted:'

function parseLatLng(raw: string | null) {
  if (!raw) return undefined
  const [lat, lng] = raw.split(',').map(Number)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return undefined
  return { lat, lng }
}

const userHtml = (heading?: number | null) => {
  const cone =
    heading === undefined || heading === null
      ? ''
      : `<span class="user-marker-cone" style="transform: translate(-50%, -100%) rotate(${Math.round(heading)}deg)"></span>`
  return `${cone}<span class="user-marker-ring"></span><span class="user-marker-dot"></span>`
}

type SearchPhase = 'closed' | 'open' | 'closing'
type Modal = 'focused' | 'route' | null
type WalkMetric = { distanceM?: number; durationS?: number; estimate?: boolean }

export function MapPage() {
  const { t } = useI18n()
  const [searchParams, setSearchParams] = useSearchParams()
  const geo = useGeolocation()
  const poiQuery = usePOI()
  const poiData = poiQuery.data
  const visited = useVisited()
  // Dev-only preview: ?state=search|drawer|peek|notif|focused|routeoff
  const preview = import.meta.env.DEV ? searchParams.get('state') : null
  const urlOrigin = parseLatLng(searchParams.get('origin'))
  const urlIds = (searchParams.get('poi') || '').split(',').filter(Boolean)
  const initialSingle = !preview && urlIds.length === 1 ? urlIds[0] : null
  const initialRoute = Boolean(initialSingle) && searchParams.get('route') === '1'
  const initialRoutePoi = initialRoute ? initialSingle : null
  const initialView =
    (initialRoute &&
      (searchParams.get('view') ||
        (searchParams.get('drawer') === '1' ? initialSingle : null))) ||
    null

  const [query, setQuery] = useState('')
  const [searchPhase, setSearchPhase] = useState<SearchPhase>(preview === 'search' ? 'open' : 'closed')
  const [selected, setSelected] = useState<string | null>(initialRoute ? initialView : initialSingle)
  const [routePoi, setRoutePoi] = useState<string | null>(initialRoutePoi)
  const [sheetClosing, setSheetClosing] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(
    preview === 'drawer' || preview === 'peek'
      ? true
      : initialSingle
        ? initialRoute
          ? Boolean(initialView)
          : true
        : false,
  )
  const [barClosing, setBarClosing] = useState(false)
  const [sheetHeight, setSheetHeight] = useState(0)
  const [routeStarted, setRouteStarted] = useState(initialRoute)
  const [routeExpanded, setRouteExpanded] = useState(preview === 'route-list')
  const [previewDismissed, setPreviewDismissed] = useState(false)
  const [modal, setModal] = useState<Modal>(
    preview === 'focused' ? 'focused' : preview === 'routeoff' ? 'route' : null,
  )
  const [markerVersion, setMarkerVersion] = useState(0)

  const container = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const markers = useRef<L.LayerGroup | null>(null)
  const markerRefs = useRef(new Map<string, L.Marker>())
  const routeLayers = useRef<L.Polyline[]>([])
  const fittedRoute = useRef('')
  const lastFocused = useRef<{ id: string; sheetHeight: number } | null>(null)
  const handoffToBar = useRef(false)
  const barAction = useRef<'reopen' | 'end' | null>(null)
  const initialCentered = useRef(false)

  const allPois = useMemo(() => poiData?.data || [], [poiData])
  // The seed POIs sit north of the old hard-coded centre, so derive the
  // default view from the data instead of a stale constant.
  const defaultCenter = useMemo<[number, number]>(() => {
    if (!allPois.length) return CENTER
    let lat = 0
    let lng = 0
    for (const poi of allPois) {
      lat += poi.latitude
      lng += poi.longitude
    }
    return [lat / allPois.length, lng / allPois.length]
  }, [allPois])
  const pois = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return allPois
    return allPois.filter(
      (poi) =>
        siteName(poi, t).toLowerCase().includes(needle) ||
        kategoriName(poi.kategori.nama, t).toLowerCase().includes(needle),
    )
  }, [allPois, query, t])

  const queryIds = Array.from(
    new Set((searchParams.get('poi') || '').split(',').filter(Boolean)),
  ).slice(0, 10)
  const previewRoute =
    preview === 'route' || preview === 'route-list' || preview === 'route-done'
  const previewIds = useMemo(
    () => (previewRoute ? allPois.slice(0, 4).map((poi) => poi.identifier) : []),
    [previewRoute, allPois],
  )
  const pageIds = previewRoute ? previewIds : queryIds
  const queryKey = pageIds.join(',')
  const hasGeo = geo.lat !== undefined && geo.lng !== undefined
  const originCoords = hasGeo ? { lat: geo.lat as number, lng: geo.lng as number } : undefined
  // A category route opened from Home carries the origin that produced the
  // card's numbers, so the map must use the same starting point.
  const originForSort = urlOrigin ?? originCoords
  // Same recommendation definition as Home so the Rec label matches its cards.
  const recommendedIds = useMemo(() => {
    const ordered = hasGeo
      ? nearestPOIs(allPois, geo.lat as number, geo.lng as number)
      : [...allPois].sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
    return new Set(recommendedFromOrdered(ordered, visited).map((poi) => poi.identifier))
  }, [allPois, hasGeo, geo.lat, geo.lng, visited])

  // Nearest-first from the visitor; ids keep their URL order when there is no fix.
  const orderedIds = useMemo(() => {
    if (pageIds.length < 2 || !originForSort) return pageIds
    const list = pageIds
      .map((identifier) => allPois.find((poi) => poi.identifier === identifier))
      .filter((poi): poi is POI => Boolean(poi))
    if (list.length !== pageIds.length) return pageIds
    return nearestPOIs(list, originForSort.lat, originForSort.lng).map((poi) => poi.identifier)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, allPois, originForSort?.lat, originForSort?.lng])

  const categoryRoute = orderedIds.length >= 2

  const routeIds = categoryRoute ? orderedIds : routeStarted && routePoi ? [routePoi] : []
  // Snapshot the starting point once per route: refetching on every GPS tick
  // would spam the API and re-fit an active route.
  const [routeOrigin, setRouteOrigin] = useState<{ lat: number; lng: number } | undefined>(
    () => urlOrigin ?? originCoords,
  )
  // Snapshot once per route identity; a new category/single route resets it.
  const snapshotId = categoryRoute
    ? `category:${queryKey}`
    : routeStarted && routePoi
      ? `single:${routePoi}`
      : ''
  const snapshotDone = useRef('')
  useEffect(() => {
    if (!snapshotId) {
      snapshotDone.current = ''
      return
    }
    const missingOrigin = !routeOrigin
    if (snapshotDone.current === snapshotId && !missingOrigin) return
    snapshotDone.current = snapshotId
    setRouteOrigin(categoryRoute ? (urlOrigin ?? originCoords) : originCoords)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshotId, originCoords?.lat, originCoords?.lng])
  const routeKey = `${routeIds.join(',')}|${routeOrigin ? `${routeOrigin.lat},${routeOrigin.lng}` : ''}`
  const { data: routeData, isError: routeError } = useRute(routeIds, routeOrigin)
  const routeWalkQuery = useWalkMatrix(routeOrigin)
  const routeStatus: RouteStatus =
    routeIds.length === 0
      ? 'idle'
      : routeError
        ? 'error'
        : !routeData
          ? 'loading'
          : 'ready'

  const routeStops = useMemo(
    () =>
      orderedIds
        .map((identifier) => allPois.find((poi) => poi.identifier === identifier))
        .filter((poi): poi is POI => Boolean(poi)),
    [orderedIds, allPois],
  )
  const routeItinerary = useMemo(
    () =>
      routeWalkQuery.data?.data
        ? itineraryFromMatrix(routeStops, routeWalkQuery.data.data)
        : undefined,
    [routeStops, routeWalkQuery.data],
  )
  // The bar total stays on the matrix so it matches the Home card. Per-stop
  // rows only use matrix distances when the polyline has the same ORS source.
  const matrixStopsMatchRoute =
    routeWalkQuery.data?.data.source === 'ors' &&
    (routeData?.data.source === undefined || routeData.data.source === 'ors')
  const routeCoords = useMemo(
    () =>
      routeData?.data
        ? routeData.data.geometry.coordinates.map(([lng, lat]) => [lat, lng] as [number, number])
        : undefined,
    [routeData],
  )
  // Remaining distance per stop follows the drawn polyline from the visitor's
  // current position; the bar's total stays fixed for the whole route.
  const stopDistances = useMemo(() => {
    const user = hasGeo ? { lat: geo.lat as number, lng: geo.lng as number } : undefined
    if (routeItinerary && matrixStopsMatchRoute && routeCoords) {
      return routeCoords
        ? remainingFromStopDistances(routeItinerary.stopDistancesM, routeCoords, user)
        : routeItinerary.stopDistancesM
    }
    if (!routeCoords) return undefined
    const base = routeData?.data.stop_distances_m
    return base
      ? remainingFromStopDistances(base, routeCoords, user)
      : remainingDistancesToStops(routeCoords, routeStops, user)
  }, [routeCoords, routeStops, routeData, routeItinerary, matrixStopsMatchRoute, hasGeo, geo.lat, geo.lng])
  const visitedIds = preview === 'route-done' ? previewIds : visited
  const nextStop = routeStops.find((stop) => !visitedIds.includes(stop.identifier))

  const previewPoi =
    !previewDismissed && (preview === 'drawer' || preview === 'peek') ? allPois[0] : undefined
  const selectedPOI = useMemo(
    () => allPois.find((poi) => poi.identifier === selected) || previewPoi || null,
    [allPois, selected, previewPoi],
  )

  if (preview === 'single-route' && !previewDismissed && !selected && allPois[0]) {
    setSelected(allPois[0].identifier)
    setRoutePoi(allPois[0].identifier)
    setRouteStarted(true)
    setDrawerOpen(false)
  }

  const barPoi = useMemo(
    () => allPois.find((poi) => poi.identifier === routePoi) || null,
    [allPois, routePoi],
  )
  const navigatingDrawer = routeStarted && Boolean(selected) && selected === routePoi
  const walkQuery = useWalkMatrix(originCoords)
  const walkById = useMemo(
    () => new Map((walkQuery.data?.data.pois || []).map((entry) => [entry.identifier, entry])),
    [walkQuery.data],
  )
  const originLat = originCoords?.lat
  const originLng = originCoords?.lng
  const selectedMetric: WalkMetric = useMemo(() => {
    if (!selectedPOI || originLat === undefined || originLng === undefined) return {}
    const hit = walkById.get(selectedPOI.identifier)
    if (hit) {
      return {
        distanceM: hit.distance_m,
        durationS: hit.duration_s,
        estimate: walkQuery.data?.data.source !== 'ors',
      }
    }
    const distance = distanceMeters(originLat, originLng, selectedPOI.latitude, selectedPOI.longitude)
    return { distanceM: distance, durationS: distance / WALKING_MPS, estimate: true }
  }, [selectedPOI, originLat, originLng, walkById, walkQuery.data])

  const openSearch = () => setSearchPhase('open')
  // Keep the route's origin in the URL while sheets open/close; otherwise the
  // category order would be recomputed from a newer GPS fix.
  const withOrigin = useCallback(
    (params: Record<string, string>) =>
      routeOrigin
        ? { ...params, origin: `${routeOrigin.lat},${routeOrigin.lng}` }
        : params,
    [routeOrigin],
  )
  const closeSearch = useCallback(() => {
    setQuery('')
    setSearchPhase((phase) => (phase === 'open' ? 'closing' : phase))
  }, [])

  const openSheet = useCallback(
    (identifier: string) => {
      setSelected(identifier)
      setDrawerOpen(true)
      setSheetClosing(false)
      setRouteExpanded(false)
      lastFocused.current = null
      if (routeStarted && routePoi) {
        setSearchParams(
          withOrigin({ poi: routePoi, route: '1', view: identifier }),
          { replace: true },
        )
        return
      }
      if (categoryRoute) {
        setSearchParams(withOrigin({ poi: orderedIds.join(','), view: identifier }), {
          replace: true,
        })
        return
      }
      setRouteStarted(false)
      setSearchParams({ poi: identifier }, { replace: true })
    },
    [routeStarted, routePoi, categoryRoute, orderedIds, setSearchParams, withOrigin],
  )
  const openSheetRef = useRef(openSheet)
  useEffect(() => {
    openSheetRef.current = openSheet
  }, [openSheet])
  const closeSheet = () => setSheetClosing(true)
  const finishClose = useCallback(() => {
    setSheetClosing(false)
    if (routeStarted && routePoi) {
      // Navigating: closing the sheet returns to the route bar (destination kept).
      setDrawerOpen(false)
      setSelected(routePoi)
      setSearchParams(withOrigin({ poi: routePoi, route: '1' }), { replace: true })
      return
    }
    if (categoryRoute) {
      // Category route: closing the sheet returns to the route bar.
      setDrawerOpen(false)
      setSelected(null)
      setSearchParams(withOrigin({ poi: orderedIds.join(',') }), { replace: true })
      return
    }
    setSelected(null)
    setDrawerOpen(true)
    setRouteStarted(false)
    setRoutePoi(null)
    setPreviewDismissed(true)
    setSearchParams({}, { replace: true })
  }, [routeStarted, routePoi, categoryRoute, orderedIds, setSearchParams, withOrigin])
  const finishDrawerExit = useCallback(() => {
    if (handoffToBar.current) {
      handoffToBar.current = false
      setSheetClosing(false)
      setDrawerOpen(false)
      return
    }
    finishClose()
  }, [finishClose])
  const closeBar = (action: 'reopen' | 'end') => {
    barAction.current = action
    setBarClosing(true)
  }
  const finishBarExit = useCallback(() => {
    const action = barAction.current
    barAction.current = null
    setBarClosing(false)
    if (action === 'reopen') {
      setDrawerOpen(true)
      lastFocused.current = null
      if (routePoi) {
        setSelected(routePoi)
        setSearchParams(
          withOrigin({ poi: routePoi, route: '1', view: routePoi }),
          { replace: true },
        )
      }
      return
    }
    setSelected(null)
    setDrawerOpen(true)
    setRouteStarted(false)
    setRoutePoi(null)
    setPreviewDismissed(true)
    setSearchParams({}, { replace: true })
  }, [routePoi, setSearchParams, withOrigin])

  const startJourney = () => {
    if (geo.error) {
      setModal('route')
      return
    }
    if (!originCoords) return
    setRouteOrigin(originCoords)
    setRouteStarted(true)
    if (selected) setRoutePoi(selected)
    handoffToBar.current = true
    setSheetClosing(true)
    if (selected) {
      setSearchParams(
        { poi: selected, route: '1', origin: `${originCoords.lat},${originCoords.lng}` },
        { replace: true },
      )
    }
  }
  const locate = () => {
    if (!hasGeo) {
      if (geo.error) setModal('focused')
      else if (!geo.requested) geo.request()
      return
    }
    map.current?.flyTo([geo.lat as number, geo.lng as number], 17)
  }
  const closeRoute = () => {
    setRouteExpanded(false)
    setRouteOrigin(undefined)
    snapshotDone.current = ''
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith(FITTED_KEY)) sessionStorage.removeItem(key)
    }
    setSearchParams({}, { replace: true })
  }

  useEffect(() => {
    if (searchPhase !== 'closing') return
    const timer = setTimeout(() => setSearchPhase('closed'), PILL_EXIT_MS)
    return () => clearTimeout(timer)
  }, [searchPhase])

  useEffect(() => {
    if (!container.current || map.current) return
    const instance = L.map(container.current, { zoomControl: false }).setView(CENTER, DEFAULT_ZOOM)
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

  // A clean /map entry centres on the POI cluster once, after layout, so the
  // first paint cannot leave the map outside Banyumas Old Town.
  useEffect(() => {
    if (initialCentered.current) return
    if (!map.current || allPois.length === 0) return
    const clean =
      urlIds.length === 0 &&
      !urlOrigin &&
      !searchParams.get('route') &&
      !searchParams.get('state')
    if (!clean) return
    const timer = setTimeout(() => {
      if (initialCentered.current) return
      initialCentered.current = true
      map.current?.invalidateSize()
      map.current?.setView(defaultCenter, DEFAULT_ZOOM)
    }, 0)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allPois, defaultCenter, urlIds.length, urlOrigin, searchParams])

  // Markers are created once; state changes only toggle classes so the fill
  // colour can transition instead of flashing a rebuilt icon.
  useEffect(() => {
    if (markers.current) markers.current.clearLayers()
    markerRefs.current.clear()
    if (!markers.current) return
    for (const poi of pois) {
      const marker = L.marker([poi.latitude, poi.longitude], {
        title: siteName(poi, t),
        icon: L.divIcon({
          className: 'map-pin-wrap',
          html: pinHtml(),
          iconSize: [22, 32],
          iconAnchor: [11, 32],
        }),
      })
      marker.on('click', () => openSheetRef.current(poi.identifier))
      marker.on('add', () => {
        const element = marker.getElement()
        if (!element) return
        element.setAttribute('role', 'button')
        element.setAttribute('aria-label', siteName(poi, t))
        element.addEventListener('keydown', (event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          openSheetRef.current(poi.identifier)
        })
      })
      markers.current.addLayer(marker)
      markerRefs.current.set(poi.identifier, marker)
    }
    // Bump after rebuilding so the state effect below reapplies visited,
    // muted, and active classes to the fresh marker elements.
    setMarkerVersion((version) => version + 1)
  }, [pois, t])

  const routeIdsKey = routeIds.join(',')
  useEffect(() => {
    const inRoute = new Set(routeIdsKey ? routeIdsKey.split(',') : [])
    const routeActive = routeStarted || categoryRoute
    for (const [identifier, marker] of markerRefs.current) {
      const element = marker.getElement()
      const pin = element?.querySelector('.map-pin')
      const badge = element?.querySelector('.map-pin__badge')
      const focused = identifier === selected
      // With a route active, membership in the route decides the colour;
      // otherwise the open drawer focuses the site.
      const red = routeActive ? inRoute.has(identifier) : !selected || focused
      pin?.classList.toggle('map-pin--active', focused)
      pin?.classList.toggle('map-pin--visited', visitedIds.includes(identifier))
      pin?.classList.toggle('map-pin--muted', !red)
      if (badge) {
        const index = orderedIds.indexOf(identifier)
        badge.textContent = categoryRoute && index >= 0 ? String(index + 1) : ''
      }
    }
  }, [
    selected,
    visitedIds,
    orderedIds,
    categoryRoute,
    routeStarted,
    routeIdsKey,
    markerVersion,
  ])

  // Draw the polyline only when the route itself changes; GPS ticks must not
  // redraw or refit an active route.
  useEffect(() => {
    if (!map.current) return
    for (const layer of routeLayers.current) layer.remove()
    routeLayers.current = []
    if (!routeData?.data || routeIds.length + (originCoords ? 1 : 0) < 2) {
      fittedRoute.current = ''
      return
    }
    const points = routeData.data.geometry.coordinates.map(
      ([lng, lat]) => [lat, lng] as [number, number],
    )
    const casing = L.polyline(points, {
      color: '#D8DFDC',
      weight: 8,
      opacity: 0.9,
      lineCap: 'round',
      lineJoin: 'round',
      className: 'route-casing',
    }).addTo(map.current)
    const line = L.polyline(points, {
      color: PIN_RED,
      weight: 5,
      opacity: 1,
      lineCap: 'round',
      lineJoin: 'round',
      className: 'animate-route-in',
    }).addTo(map.current)
    routeLayers.current = [casing, line]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeData, routeKey])

  // Fit to the site cluster, not the whole geometry: a visitor testing from
  // 20 km away must not shrink the heritage cluster to a few pixels.
  useEffect(() => {
    if (!map.current || !routeData?.data) return
    if (routeIds.length + (routeOrigin ? 1 : 0) < 2) return
    if (selected && drawerOpen) return
    if (fittedRoute.current === routeKey) return
    const instance = map.current
    instance.invalidateSize()
    const storageKey = `${FITTED_KEY}${routeKey}`
    const saved = sessionStorage.getItem(storageKey)
    if (saved) {
      try {
        const view = JSON.parse(saved) as { lat: number; lng: number; zoom: number }
        if (Number.isFinite(view.lat) && Number.isFinite(view.lng)) {
          fittedRoute.current = routeKey
          instance.setView([view.lat, view.lng], view.zoom)
          return
        }
      } catch {
        sessionStorage.removeItem(storageKey)
      }
    }

    fittedRoute.current = routeKey
    const stopPoints = routeStops.map(
      (stop) => [stop.latitude, stop.longitude] as [number, number],
    )
    const points =
      stopPoints.length > 0
        ? stopPoints
        : routeData.data.geometry.coordinates.map(
            ([lng, lat]) => [lat, lng] as [number, number],
          )
    if (hasGeo && stopPoints.length > 0 && geo.lat !== undefined && geo.lng !== undefined) {
      const nearestStop = Math.min(
        ...routeStops.map((stop) =>
          distanceMeters(geo.lat as number, geo.lng as number, stop.latitude, stop.longitude),
        ),
      )
      if (nearestStop <= 1500) points.unshift([geo.lat, geo.lng])
    }
    if (points.length === 1) {
      instance.setView(points[0], 17)
    } else {
      instance.fitBounds(L.latLngBounds(points), {
        paddingTopLeft: [24, 24],
        paddingBottomRight: [24, categoryRoute ? 114 : 140],
      })
    }
    const center = instance.getCenter()
    sessionStorage.setItem(
      storageKey,
      JSON.stringify({ lat: center.lat, lng: center.lng, zoom: instance.getZoom() }),
    )
  }, [routeData, routeKey, drawerOpen, selected, routeStops, hasGeo, geo.lat, geo.lng, categoryRoute]) // eslint-disable-line react-hooks/exhaustive-deps

  // Centre the selected marker in the map area that stays visible above the sheet.
  // While navigating, the drawer shows the visitor instead (effect below).
  useEffect(() => {
    if (!selected || !selectedPOI || !map.current) return
    if (routeStarted || categoryRoute) return
    const measured = sheetHeight > 0
    const last = lastFocused.current
    if (last?.id === selected && (last.sheetHeight > 0 || !measured)) return
    lastFocused.current = { id: selected, sheetHeight }
    const instance = map.current
    const zoom = Math.max(instance.getZoom(), 16)
    const centre = instance.project([selectedPOI.latitude, selectedPOI.longitude], zoom)
    centre.y += sheetHeight / 2
    instance.setView(instance.unproject(centre, zoom), zoom, { animate: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, selectedPOI, sheetHeight, routeStarted, categoryRoute, navigatingDrawer])

  useEffect(() => {
    if (!map.current || !hasGeo) return
    const instance = map.current
    const lat = geo.lat as number
    const lng = geo.lng as number
    const layers: L.Layer[] = []
    if (geo.accuracy !== undefined && geo.accuracy >= 10 && geo.accuracy < 50) {
      layers.push(
        L.circle([lat, lng], {
          radius: geo.accuracy,
          color: '#4285F4',
          weight: 1,
          opacity: 0.35,
          fillColor: '#4285F4',
          fillOpacity: 0.12,
          className: 'accuracy-ring',
        }).addTo(instance),
      )
    }
    layers.push(
      L.marker([lat, lng], {
        icon: L.divIcon({
          className: 'user-marker',
          html: userHtml(geo.heading),
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        }),
        interactive: false,
        keyboard: false,
      }).addTo(instance),
    )
    return () => {
      for (const layer of layers) layer.remove()
    }
  }, [hasGeo, geo.lat, geo.lng, geo.accuracy, geo.heading])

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
  const scrimVisible = searchVisible || Boolean(selected && drawerOpen && !sheetClosing)
  const locating = !hasGeo && !geo.error

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface">
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div ref={container} className="absolute inset-0 isolate" />

        {poiQuery.isError && (
          <div className="absolute inset-0 z-40 grid place-items-center bg-surface px-[15px]">
            <ErrorCard
              kind={errorKind(poiQuery.error)}
              onRetry={() => void poiQuery.refetch()}
            />
          </div>
        )}

        {scrimVisible && (
          <div
            data-testid="map-scrim"
            className="absolute inset-0 z-10"
            aria-hidden="true"
            onClick={() => {
              if (searchVisible) closeSearch()
              else closeSheet()
            }}
          />
        )}

        {searchVisible ? (
          <div
            role="search"
            className={`absolute inset-x-[15px] top-[15px] z-30 flex h-[50px] items-center gap-[10px] rounded-[16px] border border-line bg-surface px-[16px] ${
              searchPhase === 'closing' ? 'animate-pill-out pointer-events-none' : 'animate-pill-in'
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
        ) : selected && drawerOpen ? null : (
          <div className="absolute right-[15px] top-[15px] z-30 flex flex-col gap-[10px]">
            {!(routeStarted || categoryRoute) && (
              <button
                type="button"
                aria-label={t('map.search')}
                onClick={openSearch}
                className="animate-slide-in-right flex h-[50px] w-[50px] items-center justify-center rounded-pill border border-line bg-surface-raised"
              >
                <Search size={24} strokeWidth={2} className="text-muted" aria-hidden="true" />
              </button>
            )}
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

        {categoryRoute && !selected && (nextStop || routeStops[0]) && (
          <RouteBar
            poi={(nextStop || routeStops[0]) as POI}
            finished={!nextStop}
            stops={routeStops}
            visited={visitedIds}
            user={hasGeo ? { lat: geo.lat as number, lng: geo.lng as number } : undefined}
            stopDistances={stopDistances}
            distanceM={routeItinerary?.distanceM ?? routeData?.data.distance_m}
            durationS={routeItinerary?.durationS ?? routeData?.data.duration_s}
            estimate={routeItinerary ? routeWalkQuery.data?.data.source !== 'ors' : routeData?.data.fallback}
            expanded={routeExpanded}
            onToggleList={() => setRouteExpanded((open) => !open)}
            onClose={closeRoute}
            onFocusStop={(identifier) => openSheet(identifier)}
            onClosed={() => setRouteExpanded(false)}
          />
        )}

        {selectedPOI && drawerOpen && (
          <MapDrawer
            poi={selectedPOI}
            distanceM={selectedMetric.distanceM}
            durationS={selectedMetric.durationS}
            estimate={selectedMetric.estimate}
            closing={sheetClosing}
            navigating={navigatingDrawer}
            changeDestination={(routeStarted || categoryRoute) && !navigatingDrawer}
            journeyDisabled={locating}
            routeStatus={routeStarted ? routeStatus : 'idle'}
            recommended={recommendedIds.has(selectedPOI.identifier)}
            onHeight={setSheetHeight}
            onClose={closeSheet}
            onClosed={finishDrawerExit}
            onStartJourney={startJourney}
          />
        )}

        {routeStarted && barPoi && !drawerOpen && (
          <RouteBar
            poi={barPoi}
            distanceM={routeItinerary?.distanceM ?? routeData?.data.distance_m}
            durationS={routeItinerary?.durationS ?? routeData?.data.duration_s}
            estimate={routeItinerary ? routeWalkQuery.data?.data.source !== 'ors' : routeData?.data.fallback}
            closing={barClosing}
            onReopen={() => closeBar('reopen')}
            onClose={() => closeBar('end')}
            onClosed={finishBarExit}
          />
        )}
      </div>

      {preview === 'notif' && allPois[0] && (
        <NotificationCard text={t('map.notifEnter', { nama: siteName(allPois[0], t) })} />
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
