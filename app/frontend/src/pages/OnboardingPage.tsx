import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import Topography from '../components/backgrounds/Topography'
import { useGeolocation } from '../hooks/useGeolocation'
import { useTheme } from '../hooks/useTheme'
import { LANGUAGES, useI18n } from '../i18n'
import { isOnboarded, markOnboarded } from '../utils/onboarding'

const mediaMatches = (query: string): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia(query).matches

const cssVar = (name: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback

export function OnboardingPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { request } = useGeolocation()
  const { lang, setLang, t } = useI18n()
  const { theme } = useTheme()
  const [starting, setStarting] = useState(false)

  const dark = theme === 'dark'
  const topo = {
    low: cssVar('--accent-soft', dark ? '#3d3420' : '#e8dcb0'),
    mid: cssVar('--border', dark ? '#3a3831' : '#d8dfdc'),
    high: cssVar('--surface-raised', dark ? '#0f0d09' : '#f5f7f6'),
  }

  const reduceMotion = mediaMatches('(prefers-reduced-motion: reduce)')
  const isTouch = mediaMatches('(pointer: coarse)')

  const from = (location.state as { from?: string } | null)?.from
  const target = from?.startsWith('/') && !from.startsWith('//') ? from : '/home'

  const start = async () => {
    if (starting) return
    setStarting(true)
    try {
      await request()
    } finally {
      markOnboarded()
      navigate(target, { replace: true })
    }
  }

  if (isOnboarded()) {
    return <Navigate to={target} replace />
  }

  return (
    <div className="relative min-h-dvh w-full overflow-hidden bg-surface-raised">
      <div className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
        <Topography
          key={theme}
          lowColor={topo.low}
          midColor={topo.mid}
          highColor={topo.high}
          speed={0.1}
          bands={1}
          glow={0.1}
          opacity={0.6}
          animated={!reduceMotion}
          mouseInteraction={!isTouch}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: 'color-mix(in srgb, var(--surface-raised) 12%, transparent)',
            backdropFilter: 'blur(0.5px)',
            WebkitBackdropFilter: 'blur(0.5px)',
          }}
        />
      </div>

      {/* FigCraft: outer 402 frame (mobile example), blocks maxWidth 500. */}
      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-[540px] flex-col justify-between gap-[25px] px-5 py-5">
        {/* Logo */}
        <div className="flex w-full flex-col items-center gap-[10px]">
          <img
            src="/assets/logo/unsoed.svg"
            alt="Universitas Jenderal Soedirman"
            className="h-[75px] w-[75px]"
          />
          <span className="text-center font-heading text-[12px] font-medium leading-[14px] text-accent">
            UNIVERSITAS JENDERAL SOEDIRMAN
          </span>
        </div>

        {/* Words */}
        <div className="flex min-h-[139px] w-full flex-col items-center gap-5 text-center text-ink">
          <p className="w-full font-heading text-[16px] font-medium leading-[19px]">
            {t('onboarding.welcome')}
          </p>
          <h1 className="w-full font-heading text-[24px] font-bold leading-[29px] [text-wrap:balance]">
            {t('onboarding.title')}
          </h1>
          <p className="w-full font-heading text-[14px] font-medium leading-[17px] [text-wrap:balance]">
            {t('onboarding.description')}
          </p>
        </div>

        {/* Language Selection */}
        <div className="relative h-[216px] w-full overflow-hidden rounded-[24px] bg-surface ring-1 ring-line">
          {LANGUAGES.map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => setLang(item.code)}
              aria-pressed={item.code === lang}
              className={`flex h-[54px] w-full items-center gap-[10px] border-b border-line px-5 text-left last:border-b-0 ${
                item.code === lang ? 'bg-line' : 'bg-surface'
              }`}
            >
              <img
                src={item.flag}
                alt=""
                className="h-[18px] w-[24px] shrink-0 rounded-[4px] object-cover ring-1 ring-line"
              />
              <span className="font-heading text-[16px] font-medium leading-[19px] text-ink">
                {item.label}
              </span>
            </button>
          ))}
          <div className="pointer-events-none absolute inset-0 rounded-[24px] border border-line" />
        </div>

        {/* Reminder */}
        <div className="flex min-h-[126px] w-full flex-col items-center justify-center gap-[5px] rounded-[24px] bg-surface px-5 py-4 ring-1 ring-line ring-inset">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="stroke-ink"
            aria-hidden="true"
          >
            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
          </svg>
          <p className="w-full max-w-[340px] text-center font-heading text-[12px] font-normal leading-[14px] text-muted [text-wrap:balance]">
            {t('onboarding.gps')}
          </p>
        </div>

        {/* Button */}
        <button
          type="button"
          onClick={() => void start()}
          disabled={starting}
          className="flex h-[50px] w-full items-center justify-center rounded-[14px] bg-accent font-heading text-[14px] font-medium leading-[17px] text-on-primary ring-1 ring-line ring-inset disabled:opacity-50"
        >
          {t('onboarding.start')}
        </button>
      </div>
    </div>
  )
}
