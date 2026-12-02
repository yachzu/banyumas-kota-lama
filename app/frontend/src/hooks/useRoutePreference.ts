import { useState } from 'react'

const KEY = 'routeAppPreference'
export type RouteApp = 'inapp' | 'external'

function read(): RouteApp {
  return localStorage.getItem(KEY) === 'external' ? 'external' : 'inapp'
}

export function useRoutePreference() {
  const [routeApp, setRouteAppState] = useState<RouteApp>(read)

  const setRouteApp = (value: RouteApp) => {
    localStorage.setItem(KEY, value)
    setRouteAppState(value)
  }

  return { routeApp, setRouteApp }
}
