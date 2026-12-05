import { useEffect, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { Camera, CameraOff, X } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useI18n } from '../i18n'

type Phase = 'warning' | 'requesting' | 'scanning' | 'denied'

// Browsers never report a dismissed permission prompt, so treat silence as a deny.
const PERMISSION_TIMEOUT_MS = 15_000

const CORNERS = [
  'M32 74.67 V56 a24 24 0 0 1 24-24 H74.67',
  'M181.33 32 H200 a24 24 0 0 1 24 24 V74.67',
  'M224 181.33 V200 a24 24 0 0 1-24 24 H181.33',
  'M74.67 224 H56 a24 24 0 0 1-24-24 V181.33',
]

export function ScanPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  // Dev-only preview: /scan?state=warning|requesting|denied|scan (no camera in scan).
  const preview = import.meta.env.DEV ? searchParams.get('state') : null
  const [phase, setPhase] = useState<Phase>(
    preview === 'scan'
      ? 'scanning'
      : preview === 'requesting'
        ? 'requesting'
        : preview === 'denied'
          ? 'denied'
          : 'warning',
  )
  const [error, setError] = useState('')

  const scanner = useRef<Html5Qrcode | null>(null)
  const scanned = useRef(false)
  const timedOut = useRef(false)
  const alive = useRef(true)
  const timer = useRef<number | undefined>(undefined)

  const stopScanner = async (instance = scanner.current) => {
    scanner.current = null
    if (!instance) return
    try {
      await instance.stop()
    } catch {
      // scanner is already stopped
    }
    try {
      instance.clear()
    } catch {
      // element already cleared
    }
  }

  useEffect(() => {
    // StrictMode remounts effects: reset this on every setup, not just mount.
    alive.current = true
    return () => {
      alive.current = false
      window.clearTimeout(timer.current)
      void stopScanner()
    }
  }, [])

  const open = (value: string) => {
    if (scanned.current) return
    const match = value.match(/\/poi\/([^/?#]+)/)
    const identifier = match?.[1] || value.trim().split('/').pop() || ''
    if (!identifier) {
      setError(t('scan.invalid'))
      return
    }
    scanned.current = true
    void stopScanner().then(() => navigate(`/poi/${identifier}`))
  }

  const requestCamera = () => {
    if (phase === 'requesting' || phase === 'scanning') return
    setError('')
    setPhase('requesting')
    timedOut.current = false
    timer.current = window.setTimeout(() => {
      timedOut.current = true
      setPhase('denied')
    }, PERMISSION_TIMEOUT_MS)

    const instance = new Html5Qrcode('qr-reader')
    void instance
      .start(
        { facingMode: 'environment' },
        { fps: 10 },
        (text) => open(text),
        () => {},
      )
      .then(() => {
        window.clearTimeout(timer.current)
        if (!alive.current) {
          void stopScanner(instance)
          return
        }
        // A late allow still counts: the timeout only stands in for no response.
        scanner.current = instance
        setPhase('scanning')
      })
      .catch((err: unknown) => {
        window.clearTimeout(timer.current)
        try {
          instance.clear()
        } catch {
          // start failed before the element was usable
        }
        if (!alive.current) return
        const name = (err as { name?: string } | null)?.name
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
          setPhase('denied')
          return
        }
        if (timedOut.current) return
        setPhase('warning')
        setError(t('common.error'))
      })
  }

  const close = () => {
    void stopScanner().then(() => navigate('/home'))
  }

  if (phase === 'scanning') {
    return (
      <div className="relative h-dvh overflow-hidden bg-black">
        <div
          id="qr-reader"
          className="absolute inset-0 [&_video]:h-full [&_video]:w-full [&_video]:object-cover"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/60 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/60 to-transparent" />
        <button
          type="button"
          aria-label={t('scan.close')}
          onClick={close}
          className="absolute right-[30px] top-[30px] text-white drop-shadow"
        >
          <X size={24} strokeWidth={2} aria-hidden="true" />
        </button>
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <svg
            viewBox="0 0 256 256"
            className="h-64 w-64 text-white drop-shadow"
            fill="none"
            stroke="currentColor"
            strokeWidth="10.67"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {CORNERS.map((path) => (
              <path key={path} d={path} />
            ))}
            <path d="M74.67 128 H181.33" />
          </svg>
        </div>
        <p
          role={error ? 'alert' : undefined}
          className={`absolute inset-x-0 bottom-[73px] px-6 text-center text-xs font-medium drop-shadow ${
            error ? 'text-red-300' : 'text-white/90'
          }`}
        >
          {error || t('scan.hint')}
        </p>
      </div>
    )
  }

  const denied = phase === 'denied'
  return (
    <div className="relative h-dvh overflow-hidden bg-surface-raised">
      <div id="qr-reader" className="absolute inset-0" />
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-[10px] px-6 text-center">
        <button
          type="button"
          aria-label={t('scan.close')}
          onClick={close}
          className="absolute right-[30px] top-[40px] text-muted"
        >
          <X size={24} strokeWidth={2} aria-hidden="true" />
        </button>
        <div className="flex w-full max-w-[390px] flex-col items-center gap-[10px] p-[10px]">
          {denied ? (
            <CameraOff size={100} strokeWidth={2} className="text-muted" aria-hidden="true" />
          ) : (
            <Camera size={100} strokeWidth={2} className="text-muted" aria-hidden="true" />
          )}
          <h1 className="font-heading text-xl font-semibold text-ink">
            {denied ? t('scan.deniedTitle') : t('scan.askTitle')}
          </h1>
          <p className="max-w-[350px] font-heading text-sm font-medium text-muted">
            {denied ? t('scan.deniedBody') : t('scan.askBody')}
          </p>
        </div>
        {!denied && (
          <button
            type="button"
            disabled={phase === 'requesting'}
            onClick={requestCamera}
            className="w-[300px] max-w-full rounded-control border border-line bg-accent py-[10px] font-heading text-base font-medium text-ink disabled:opacity-60"
          >
            {phase === 'requesting' ? t('scan.waiting') : t('scan.continue')}
          </button>
        )}
        {!denied && error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
