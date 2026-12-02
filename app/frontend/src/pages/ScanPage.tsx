import { useEffect, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { useNavigate } from 'react-router-dom'
import { BottomNav } from '../components/BottomNav'
import { useI18n } from '../i18n'

export function ScanPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const scanner = useRef<Html5Qrcode | null>(null)
  const [active, setActive] = useState(false)
  const [denied, setDenied] = useState(false)
  const [manual, setManual] = useState('')
  const [error, setError] = useState('')

  const stop = async () => {
    if (!scanner.current) return
    try {
      await scanner.current.stop()
      scanner.current.clear()
    } catch {
      // scanner is already stopped
    }
    scanner.current = null
    setActive(false)
  }

  useEffect(() => () => { void stop() }, [])

  const open = (value: string) => {
    const match = value.match(/\/poi\/([^/?#]+)/)
    const identifier = match?.[1] || value.trim().split('/').pop() || ''
    if (!identifier) {
      setError(t('scan.invalid'))
      return
    }
    void stop().then(() => navigate(`/poi/${identifier}`))
  }

  const start = async () => {
    setError('')
    try {
      const instance = new Html5Qrcode('qr-reader')
      await instance.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: 220 },
        (text) => { void open(text) },
        () => {},
      )
      scanner.current = instance
      setActive(true)
      setDenied(false)
    } catch {
      setDenied(true)
    }
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface">
      <div className="mx-auto flex min-h-0 w-full max-w-[800px] flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-none px-4 pb-6">
        <h1 className="mt-6 font-heading text-2xl font-semibold">{t('scan.title')}</h1>
        <p className="mt-2 text-sm text-muted">{t('scan.ask')}</p>

        {denied && <p className="mt-3 text-sm text-danger">{t('scan.denied')}</p>}
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}

        <div
          id="qr-reader"
          className="mt-4 min-h-64 overflow-hidden rounded-card border border-line bg-surface-raised"
        />

        <button
          type="button"
          onClick={() => (active ? void stop() : void start())}
          className="mt-4 w-full rounded-pill bg-accent py-3 font-semibold text-surface"
        >
          {active ? t('scan.stop') : t('scan.start')}
        </button>

        <div className="mt-6">
          <label htmlFor="manual-code" className="text-sm text-muted">{t('scan.manual')}</label>
          <div className="mt-2 flex gap-2">
            <input
              id="manual-code"
              value={manual}
              onChange={(event) => setManual(event.target.value)}
              placeholder={t('scan.manualPlaceholder')}
              className="min-w-0 flex-1 rounded-control border border-line px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => manual.trim() && open(manual.trim())}
              className="rounded-control border border-accent px-4 text-sm text-accent"
            >
              OK
            </button>
          </div>
        </div>
        </div>
      </div>
      <BottomNav />
    </div>
  )
}
