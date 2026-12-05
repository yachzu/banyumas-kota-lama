import { useState } from 'react'
import { readLocal, writeLocal } from '../utils/storage'

const KEY = 'routeAppPreference'
export type RouteApp = 'inapp' | 'external'

function read(): RouteApp {
  return readLocal(KEY) === 'external' ? 'external' : 'inapp'
}

export function useRoutePreference() {
  const [routeApp, setRouteAppState] = useState<RouteApp>(read)

  const setRouteApp = (value: RouteApp) => {
    writeLocal(KEY, value)
    setRouteAppState(value)
  }

  return { routeApp, setRouteApp }
}
