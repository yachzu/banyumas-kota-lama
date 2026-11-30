import { BottomNav } from '../components/BottomNav'
import { useTheme } from '../hooks/useTheme'
import { LANGUAGES, useI18n } from '../i18n'

export function AboutPage() {
  const { lang, setLang, t } = useI18n()
  const { theme, toggle } = useTheme()

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <div className="mx-auto w-full max-w-[800px] flex-1 px-4 pb-6">
        <h1 className="mt-6 font-heading text-2xl font-semibold">{t('about.title')}</h1>

        <section className="mt-6">
          <h2 className="font-heading text-sm font-semibold">{t('about.appInfo')}</h2>
          <p className="mt-2 text-sm text-muted">{t('about.appText')}</p>
        </section>

        <section className="mt-6">
          <h2 className="font-heading text-sm font-semibold">{t('about.language')}</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {LANGUAGES.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setLang(item.code)}
                className={`flex items-center gap-2 rounded-control border px-3 py-2 text-sm ${
                  item.code === lang ? 'border-accent bg-accent-soft' : 'border-line'
                }`}
              >
                <img src={item.flag} alt="" className="h-3 w-5" />
                {item.label}
              </button>
            ))}
          </div>
        </section>

        <section className="mt-6">
          <h2 className="font-heading text-sm font-semibold">{t('about.theme')}</h2>
          <button
            type="button"
            onClick={toggle}
            className="mt-2 flex w-full items-center justify-between rounded-control border border-line px-4 py-3 text-sm"
          >
            <span>{theme === 'dark' ? t('about.dark') : t('about.light')}</span>
            <span className="rounded-pill bg-accent-soft px-3 py-1 text-xs">◐</span>
          </button>
        </section>

        <section className="mt-6">
          <h2 className="font-heading text-sm font-semibold">{t('about.guide')}</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted">
            <li>{t('onboarding.description')}</li>
            <li>{t('scan.ask')}</li>
            <li>{t('map.noRoute')}</li>
          </ol>
        </section>

        <p className="mt-8 text-xs text-muted">{t('about.credits')}</p>
      </div>
      <BottomNav />
    </div>
  )
}
