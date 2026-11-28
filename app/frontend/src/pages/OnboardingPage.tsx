import { useNavigate } from 'react-router-dom'
import { LANGUAGES, useI18n } from '../i18n'

export function OnboardingPage() {
  const navigate = useNavigate()
  const { lang, setLang, t } = useI18n()

  const start = () => {
    localStorage.setItem('onboarded', 'true')
    navigate('/')
  }

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <div className="flex-1 px-6 pt-10">
        <img src="/assets/logo/unsoed.svg" alt="UNSOED" className="h-16 w-16" />
        <h1 className="mt-6 font-heading text-xl font-semibold">{t('onboarding.welcome')}</h1>
        <p className="mt-1 text-sm text-muted">{t('onboarding.title')}</p>
        <p className="mt-4 text-sm">{t('onboarding.description')}</p>

        <div className="mt-6">
          {LANGUAGES.map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => setLang(item.code)}
              className={`flex w-full items-center gap-3 border-b border-line py-3 text-left text-sm ${
                item.code === lang ? 'text-accent' : 'text-ink'
              }`}
            >
              <img src={item.flag} alt="" className="h-4 w-6" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <div className="mt-6 rounded-card border border-line bg-surface-raised p-4 text-sm">
          <p className="font-semibold">!</p>
          <p className="mt-2 text-muted">{t('onboarding.gps')}</p>
        </div>
      </div>

      <div className="sticky bottom-0 border-t border-line bg-surface p-4">
        <button
          type="button"
          onClick={start}
          className="w-full rounded-pill bg-accent py-3 font-semibold text-surface"
        >
          {t('onboarding.start')}
        </button>
      </div>
    </div>
  )
}
