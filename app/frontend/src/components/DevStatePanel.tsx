import { useLocation, useSearchParams } from 'react-router-dom'
import { DATA_STATES, IMAGE_STATES, pageStates, type DevState } from '../dev/devStates'

// Dev-only state switcher: click a chip instead of memorising query params.
// It only rewrites the URL, so the state stays shareable and survives reload.
export function DevStatePanel() {
  if (!import.meta.env.DEV) return null
  return <Panel />
}

function Panel() {
  const { pathname } = useLocation()
  const [params, setParams] = useSearchParams()
  const pageOptions = pageStates(pathname)

  const apply = (state: DevState | null) => {
    const next = new URLSearchParams(params)
    next.delete('state')
    next.delete('preview')
    if (state) next.set(state.param, state.value)
    setParams(next, { replace: true })
  }

  const active = (state: DevState) => params.get(state.param) === state.value
  const activeState = params.get('state') ?? params.get('preview')

  return (
    <details className="group fixed bottom-[80px] left-[15px] z-50 font-heading">
      <summary
        data-active={activeState ? 'true' : undefined}
        title={activeState ?? 'Dev states'}
        className={`relative flex h-[30px] w-[44px] cursor-pointer list-none items-center justify-center rounded-pill border text-xs font-medium shadow-sm [&::-webkit-details-marker]:hidden ${
          activeState ? 'border-accent bg-accent-soft text-ink' : 'border-line bg-surface text-muted'
        }`}
      >
        DEV
        {activeState && (
          <span className="absolute right-[6px] top-[5px] h-[6px] w-[6px] rounded-full bg-accent" aria-hidden="true" />
        )}
      </summary>
      <div className="absolute bottom-[36px] left-0 flex w-[220px] flex-col gap-[10px] rounded-card border border-line bg-surface p-[10px] shadow-lg">
        {pageOptions.length > 0 && (
          <div className="flex flex-col gap-[5px]">
            <p className="text-[10px] font-medium uppercase tracking-wide text-muted">Page</p>
            <div className="flex flex-wrap gap-[5px]">
              {pageOptions.map((state) => (
                <Chip key={state.value} state={state} active={active(state)} onClick={apply} />
              ))}
            </div>
          </div>
        )}
        <div className="flex flex-col gap-[5px]">
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted">Data</p>
          <div className="flex flex-wrap gap-[5px]">
            {DATA_STATES.map((state) => (
              <Chip key={state.value} state={state} active={active(state)} onClick={apply} />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-[5px]">
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted">Image</p>
          <div className="flex flex-wrap gap-[5px]">
            {IMAGE_STATES.map((state) => (
              <Chip key={state.value} state={state} active={active(state)} onClick={apply} />
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={() => apply(null)}
          className="h-[28px] rounded-control border border-line bg-surface-raised text-xs font-medium text-ink"
        >
          Normal
        </button>
      </div>
    </details>
  )
}

function Chip({
  state,
  active,
  onClick,
}: {
  state: DevState
  active: boolean
  onClick: (state: DevState) => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => onClick(state)}
      className={`h-[26px] rounded-pill border px-[10px] text-[11px] font-medium ${
        active ? 'border-accent bg-accent-soft text-ink' : 'border-line bg-surface text-muted'
      }`}
    >
      {state.label}
    </button>
  )
}
