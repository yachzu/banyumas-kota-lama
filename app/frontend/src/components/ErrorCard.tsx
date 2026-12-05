import { OctagonAlert, ServerCrash, WifiOff } from 'lucide-react'
import type { ErrorKind } from '../api/errors'
import { useI18n } from '../i18n'

// Shared failure card for data fetches. Home, Spot, Detail and Map all show the
// same thing, so a copy change lands everywhere at once.
export function ErrorCard({ kind, onRetry }: { kind: ErrorKind; onRetry: () => void }) {
  const { t } = useI18n()
  const Icon = kind === 'network' ? WifiOff : kind === 'server' ? ServerCrash : OctagonAlert
  const bodyKey =
    kind === 'network'
      ? 'home.loadErrorNetwork'
      : kind === 'server'
        ? 'home.loadErrorServer'
        : 'home.loadErrorGeneric'

  return (
    <div
      role="alert"
      className="flex w-full max-w-[372px] flex-col items-center gap-[15px] rounded-card border border-line bg-surface px-[25px] py-5 text-center"
    >
      <Icon size={80} strokeWidth={2} className="text-ink" aria-hidden="true" />
      <h2 className="font-heading text-[20px] font-medium text-ink">{t('home.loadErrorTitle')}</h2>
      <p className="font-heading text-xs font-medium leading-[14px] text-muted">{t(bodyKey)}</p>
      <button
        type="button"
        onClick={onRetry}
        className="flex h-[34px] items-center rounded-[50px] border border-line bg-accent-soft px-[15px] font-heading text-sm font-medium text-ink"
      >
        {t('common.retry')}
      </button>
    </div>
  )
}
