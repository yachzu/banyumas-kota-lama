// Dev-only UI states. Central list so the switcher, the docs and the API
// interceptor cannot drift apart.

export type DevState = {
  label: string
  param: 'state' | 'preview'
  value: string
}

const entry = (value: string, param: DevState['param'] = 'state'): DevState => ({
  label: value,
  param,
  value,
})

export const DATA_STATES: DevState[] = [
  entry('loading'),
  entry('slow'),
  entry('empty'),
  entry('network'),
  entry('server'),
  entry('generic'),
]

// Media placeholder states: forced on every <PoiImage> instead of the API.
export const IMAGE_STATES: DevState[] = ['image-loading', 'image-error'].map((value) => entry(value))

// Page previews reuse ?state=; names never overlap with DATA_STATES.
const PAGE_STATES: Record<string, DevState[]> = {
  '/map': [
    'search',
    'drawer',
    'peek',
    'notif',
    'focused',
    'routeoff',
    'route',
    'route-list',
    'route-done',
  ].map((value) => entry(value)),
  '/scan': ['warning', 'requesting', 'denied', 'scan'].map((value) => entry(value)),
  '/home': [entry('truncate', 'preview')],
}

export const pageStates = (pathname: string) => PAGE_STATES[pathname] ?? []
