import { Pause, Play } from 'lucide-react'
import { useI18n } from '../i18n'

// Shared play/pause control: the detail card and the map drawer use the same
// look, so the unavailable state cannot drift between them.
export function AudioButton({
  playing,
  unavailable = false,
  size = 40,
  iconSize = 20,
  onClick,
}: {
  playing: boolean
  unavailable?: boolean
  size?: number
  iconSize?: number
  onClick: () => void
}) {
  const { t } = useI18n()
  const label = unavailable
    ? t('detail.audioUnavailable')
    : playing
      ? t('map.pauseAudio')
      : t('map.playAudio')

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={unavailable}
      aria-label={label}
      title={unavailable ? label : undefined}
      className={`flex shrink-0 items-center justify-center rounded-pill border border-line ${
        unavailable ? 'bg-surface-raised' : 'bg-accent'
      }`}
      style={{ width: size, height: size }}
    >
      <span className="relative flex items-center justify-center">
        {playing ? (
          <Pause
            size={iconSize}
            fill="currentColor"
            aria-hidden="true"
            className={unavailable ? 'text-muted' : 'text-on-primary'}
          />
        ) : (
          <Play
            size={iconSize}
            fill="currentColor"
            aria-hidden="true"
            className={`-ml-[2px] ${unavailable ? 'text-muted' : 'text-on-primary'}`}
          />
        )}
        {unavailable && (
          <span aria-hidden="true" className="absolute h-[2px] w-[26px] -rotate-45 rounded-full bg-ink" />
        )}
      </span>
    </button>
  )
}
