import { useCallback, useEffect, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { Camera, CameraOff, Flashlight, FlashlightOff, X } from 'lucide-react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useI18n } from '../i18n'

type Phase = 'checking' | 'warning' | 'requesting' | 'scanning' | 'denied'

// Browsers never report a dismissed permission prompt, so treat silence as a deny.
const PERMISSION_TIMEOUT_MS = 15_000

const CORNERS = [
  'M56 2 H14 A12 12 0 0 0 2 14 V56',
  'M200 2 H242 A12 12 0 0 1 254 14 V56',
  'M254 200 V242 A12 12 0 0 1 242 254 H200',
  'M56 254 H14 A12 12 0 0 1 2 242 V200',
]

// html5-qrcode rejects with a plain string, so the error name alone is not enough.
function isPermissionDenied(err: unknown): boolean {
  const name = (err as { name?: string } | null)?.name ?? ''
  const text = typeof err === 'string' ? err : err instanceof Error ? err.message : String(err)
  return /NotAllowedError|PermissionDeniedError|SecurityError|permission denied|not allowed/i.test(
    `${name} ${text}`,
  )
}

export function ScanPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  // Dev-only preview: /scan?state=warning|requesting|denied|scan (no camera in scan).
  const preview = import.meta.env.DEV ? searchParams.get('state') : null
  const forced: Phase | null =
    preview === 'warning'
      ? 'warning'
      : preview === 'requesting'
        ? 'requesting'
        : preview === 'denied'
          ? 'denied'
          : preview === 'scan'
            ? 'scanning'
            : null
  const [phase, setPhase] = useState<Phase>(forced ?? 'checking')
  const [error, setError] = useState('')
  const [torchSupported, setTorchSupported] = useState(false)
  const [torchOn, setTorchOn] = useState(false)

  const scanner = useRef<Html5Qrcode | null>(null)
  const scanned = useRef(false)
  const timedOut = useRef(false)
  const alive = useRef(true)
  const starting = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const tRef = useRef(t)

  useEffect(() => {
    tRef.current = t
  }, [t])

  const stopScanner = useCallback(async (instance = scanner.current) => {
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
  }, [])

  useEffect(() => {
    // StrictMode remounts effects: reset this on every setup, not just mount.
    alive.current = true
    return () => {
      alive.current = false
      window.clearTimeout(timer.current)
      void stopScanner()
    }
  }, [stopScanner])

  const open = useCallback(
    (value: string) => {
      if (scanned.current) return
      const match = value.match(/\/poi\/([^/?#]+)/)
      const identifier = match?.[1] || value.trim().split('/').pop() || ''
      if (!identifier) {
        setError(tRef.current('scan.invalid'))
        return
      }
      scanned.current = true
      void stopScanner().then(() => navigate(`/poi/${identifier}`))
    },
    [stopScanner, navigate],
  )

  const startCamera = useCallback(
    (manual: boolean) => {
      if (starting.current || scanner.current) return
      starting.current = true
      setError('')
      setTorchOn(false)
      setTorchSupported(false)
      if (manual) {
        setPhase('requesting')
        timedOut.current = false
        timer.current = window.setTimeout(() => {
          timedOut.current = true
          setPhase('denied')
        }, PERMISSION_TIMEOUT_MS)
      } else {
        setPhase('scanning')
      }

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
          starting.current = false
          if (!alive.current) {
            void stopScanner(instance)
            return
          }
          scanner.current = instance
          setPhase('scanning')
          try {
            const torch = instance.getRunningTrackCameraCapabilities().torchFeature()
            setTorchSupported(torch.isSupported())
          } catch {
            // capabilities are unavailable on this browser/device
          }
        })
        .catch((err: unknown) => {
          window.clearTimeout(timer.current)
          starting.current = false
          setTorchOn(false)
          setTorchSupported(false)
          try {
            instance.clear()
          } catch {
            // start failed before the element was usable
          }
          if (!alive.current) return
          if (isPermissionDenied(err)) {
            setPhase('denied')
            return
          }
          if (manual && timedOut.current) return
          setPhase(manual ? 'warning' : 'scanning')
          setError(tRef.current('common.error'))
        })
    },
    [stopScanner, open],
  )

  useEffect(() => {
    if (forced) return
    let cancelled = false
    const fallback = () => {
      if (!cancelled && alive.current) setPhase('warning')
    }
    if (!navigator.permissions?.query) {
      fallback()
      return
    }
    void navigator.permissions
      .query({ name: 'camera' as PermissionName })
      .then((status) => {
        if (cancelled || !alive.current) return
        if (status.state === 'granted') {
          setPhase('scanning')
          startCamera(false)
        } else if (status.state === 'denied') {
          setPhase('denied')
        } else {
          setPhase('warning')
        }
      })
      .catch(fallback)
    return () => {
      cancelled = true
    }
  }, [forced, startCamera])

  const requestCamera = () => {
    if (phase === 'requesting' || phase === 'scanning' || phase === 'checking') return
    startCamera(true)
  }

  const toggleTorch = async () => {
    const instance = scanner.current
    if (!instance || !torchSupported) return
    try {
      const torch = instance.getRunningTrackCameraCapabilities().torchFeature()
      await torch.apply(!torchOn)
      setTorchOn(!torchOn)
    } catch {
      // ignore unsupported or failed torch changes
    }
  }

  const close = () => {
    void stopScanner().then(() => {
      if (location.key === 'default') navigate('/home', { replace: true })
      else navigate(-1)
    })
  }

  const scanning = phase === 'scanning'

  return (
    <div className={`relative h-dvh overflow-hidden ${scanning ? 'bg-black' : 'bg-surface-raised'}`}>
      <div id="qr-reader" className="absolute inset-0" />
      {scanning && (
        <>
          <button
            type="button"
            aria-label={t('scan.torch')}
            aria-pressed={torchOn}
            disabled={!torchSupported}
            onClick={() => void toggleTorch()}
            className={`absolute left-[30px] top-[30px] z-20 drop-shadow disabled:opacity-40 ${
              torchOn ? 'text-yellow-300' : 'text-white'
            }`}
          >
            {torchSupported ? (
              <Flashlight size={24} strokeWidth={2} aria-hidden="true" />
            ) : (
              <FlashlightOff size={24} strokeWidth={2} aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            aria-label={t('scan.close')}
            onClick={close}
            className="absolute right-[30px] top-[30px] z-20 text-white drop-shadow"
          >
            <X size={24} strokeWidth={2} aria-hidden="true" />
          </button>
          <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
            <div className="scan-frame relative h-64 w-64 rounded-[12px]">
              <svg
                viewBox="0 0 256 256"
                className="absolute inset-0 h-full w-full text-white drop-shadow"
                fill="none"
                stroke="currentColor"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {CORNERS.map((path) => (
                  <path key={path} d={path} />
                ))}
              </svg>
              <span className="scan-line absolute inset-x-0 mx-auto h-[2px] w-40 rounded-full bg-white/90 shadow-[0_0_8px_rgba(255,255,255,0.9)]" />
            </div>
          </div>
          <p
            role={error ? 'alert' : undefined}
            className={`absolute inset-x-0 bottom-[73px] z-20 px-6 text-center text-xs font-medium drop-shadow ${
              error ? 'text-red-300' : 'text-white/90'
            }`}
          >
            {error || t('scan.hint')}
          </p>
        </>
      )}
      {(phase === 'warning' || phase === 'requesting' || phase === 'denied') && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-[10px] bg-surface-raised px-6 text-center">
          <button
            type="button"
            aria-label={t('scan.close')}
            onClick={close}
            className="absolute right-[30px] top-[40px] text-muted"
          >
            <X size={24} strokeWidth={2} aria-hidden="true" />
          </button>
          <div className="flex w-full max-w-[390px] flex-col items-center gap-[10px] p-[10px]">
            {phase === 'denied' ? (
              <CameraOff size={100} strokeWidth={2} className="text-muted" aria-hidden="true" />
            ) : (
              <Camera size={100} strokeWidth={2} className="text-muted" aria-hidden="true" />
            )}
            <h1 className="font-heading text-xl font-semibold text-ink">
              {phase === 'denied' ? t('scan.deniedTitle') : t('scan.askTitle')}
            </h1>
            <p className="max-w-[350px] font-heading text-sm font-medium text-muted">
              {phase === 'denied' ? t('scan.deniedBody') : t('scan.askBody')}
            </p>
          </div>
          {phase !== 'denied' && (
            <button
              type="button"
              disabled={phase === 'requesting'}
              onClick={requestCamera}
              className="w-[300px] max-w-full rounded-control border border-line bg-accent py-[10px] font-heading text-base font-medium text-ink disabled:opacity-60"
            >
              {phase === 'requesting' ? t('scan.waiting') : t('scan.continue')}
            </button>
          )}
          {phase !== 'denied' && error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
