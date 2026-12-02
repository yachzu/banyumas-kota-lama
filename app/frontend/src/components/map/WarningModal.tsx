import { useEffect, useRef, useState, type ComponentType } from 'react'
import { useI18n } from '../../i18n'

type Props = {
  icon: ComponentType<{ size?: number | string; strokeWidth?: number; className?: string }>
  title: string
  body: string
  onClose: () => void
}

export function WarningModal({ icon: Icon, title, body, onClose }: Props) {
  const { t } = useI18n()
  const card = useRef<HTMLDivElement>(null)
  const [closing, setClosing] = useState(false)
  const titleId = 'warning-modal-title'

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    card.current?.focus()
    return () => previous?.focus?.()
  }, [])

  useEffect(() => {
    if (!closing) return
    const timer = setTimeout(onClose, 140)
    return () => clearTimeout(timer)
  }, [closing, onClose])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 grid place-items-center px-4"
    >
      <button
        type="button"
        aria-label={t('map.close')}
        onClick={() => setClosing(true)}
        className="animate-fade-in-150 absolute inset-0 bg-black/40"
      />
      <div
        ref={card}
        tabIndex={-1}
        className={`relative flex w-full max-w-[325px] flex-col items-center gap-[25px] rounded-card border border-line bg-surface px-[25px] py-[20px] text-center ${
          closing ? 'animate-modal-out' : 'animate-modal-in'
        }`}
      >
        <Icon size={80} strokeWidth={2} className="text-ink" aria-hidden="true" />
        <div className="flex flex-col gap-[10px]">
          <h2 id={titleId} className="font-heading text-[20px] font-medium text-ink">
            {title}
          </h2>
          <p className="font-heading text-xs font-medium text-muted">{body}</p>
        </div>
      </div>
    </div>
  )
}
