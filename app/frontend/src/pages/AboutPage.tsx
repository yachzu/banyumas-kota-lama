import { useEffect, useRef, useState } from 'react'
import { Check, ChevronRight, Moon, Sun } from 'lucide-react'
import { BottomNav } from '../components/BottomNav'
import { useRoutePreference } from '../hooks/useRoutePreference'
import { useTheme } from '../hooks/useTheme'
import { LANGUAGES, useI18n } from '../i18n'

export function AboutPage() {
  const { lang, setLang, t } = useI18n()
  const { theme, toggle } = useTheme()
  const { routeApp, setRouteApp } = useRoutePreference()
  const [openFaq, setOpenFaq] = useState(-1)
  const [spinCount, setSpinCount] = useState(0)
  const langMenu = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      const menu = langMenu.current
      if (menu && !menu.contains(event.target as Node)) menu.open = false
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && langMenu.current) langMenu.current.open = false
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  const toggleTheme = () => {
    toggle()
    setSpinCount((count) => count + 1)
  }

  const faqs = [1, 2, 3, 4, 5, 6, 7].map((n) => ({
    question: t(`about.faq${n}`),
    answer: t(`about.faq${n}Answer`),
  }))

  const steps = [1, 2, 3].map((n) => ({
    number: n,
    title: t(`about.step${n}Title`),
    description: t(`about.step${n}Description`),
  }))

  const [appTextBefore, appTextAfter] = t('about.appText').split('{title}')

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface-raised">
      <div className="relative mx-auto flex min-h-0 w-full max-w-[800px] flex-1 flex-col">
        <header className="absolute inset-x-0 top-0 z-20 flex h-[75px] items-center justify-between rounded-b-[32px] bg-accent px-5">
          <h1 className="font-heading text-[20px] font-medium text-on-primary">{t('about.title')}</h1>

          <div className="flex items-center gap-[10px]">
            {/* ponytail: <details> handles the language menu without extra state. */}
            <details ref={langMenu} className="group relative">
              <summary
                aria-label={t('about.language')}
                className="flex h-[38px] cursor-pointer list-none items-center gap-[5px] rounded-pill border border-line bg-surface pl-[15px] pr-[10px] [&::-webkit-details-marker]:hidden"
              >
                <img
                  src={LANGUAGES.find((item) => item.code === lang)?.flag}
                  alt=""
                  className="h-[18px] w-6 rounded-sm border border-line object-cover"
                />
                <span className="font-heading text-base font-medium leading-none text-ink">
                  {lang.toUpperCase()}
                </span>
                <ChevronRight
                  size={16}
                  className="text-muted motion-safe:transition-transform motion-safe:duration-150 group-open:rotate-90"
                  aria-hidden="true"
                />
              </summary>
              <div className="absolute right-0 top-[44px] z-10 flex w-max max-w-[calc(100vw-60px)] flex-col rounded-card border border-line bg-surface p-[10px] shadow-lg">
                {LANGUAGES.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    aria-pressed={item.code === lang}
                    onClick={(event) => {
                      setLang(item.code)
                      event.currentTarget.closest('details')?.removeAttribute('open')
                    }}
                    className={`flex h-[39px] items-center gap-[10px] rounded-control p-[10px] text-left font-heading text-sm font-medium text-ink ${
                      item.code === lang ? 'bg-surface-raised' : ''
                    }`}
                  >
                    <img src={item.flag} alt="" className="h-[18px] w-6 rounded-sm border border-line object-cover" />
                    <span className="whitespace-nowrap">{item.label}</span>
                    {item.code === lang && <Check size={16} className="ml-auto text-muted" aria-hidden="true" />}
                  </button>
                ))}
              </div>
            </details>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t('about.theme')}
              className="flex h-[38px] w-[38px] items-center justify-center rounded-pill border border-line bg-surface"
            >
              <span className="relative block h-5 w-5">
                {/* ponytail: counter starts at 0 so the spin only replays after a click. */}
                <Sun
                  key={`sun-${spinCount}`}
                  size={20}
                  strokeWidth={2}
                  aria-hidden="true"
                  className={`absolute inset-0 text-ink motion-safe:transition-opacity motion-safe:duration-150 ${
                    theme === 'dark'
                      ? 'opacity-0'
                      : `opacity-100 ${spinCount > 0 ? 'motion-safe:animate-[spin_300ms_ease-out]' : ''}`
                  }`}
                />
                <Moon
                  key={`moon-${spinCount}`}
                  size={20}
                  strokeWidth={2}
                  aria-hidden="true"
                  className={`absolute inset-0 text-ink motion-safe:transition-opacity motion-safe:duration-150 ${
                    theme === 'dark'
                      ? `opacity-100 ${spinCount > 0 ? 'motion-safe:animate-[spin_300ms_ease-out]' : ''}`
                      : 'opacity-0'
                  }`}
                />
              </span>
            </button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-none pt-[75px]">
        <div className="flex flex-col gap-5 px-[15px] pt-5 pb-[15px]">
          <section className="flex flex-col gap-5">
            <h2 className="font-heading text-base font-medium text-ink">{t('about.appInfo')}</h2>
            <div className="flex flex-col gap-[10px] rounded-card border border-line bg-surface p-5 text-center">
              <p className="font-heading text-base font-semibold text-ink">{t('about.appTitle')}</p>
              <p className="font-heading text-sm font-medium text-ink">{t('about.appSubtitle')}</p>
              <p className="text-justify font-heading text-xs font-medium leading-5 text-muted">
                {appTextBefore}
                <strong className="font-semibold text-ink">{t('about.researchTitle')}</strong>
                {appTextAfter}
              </p>
            </div>
          </section>

          <section className="flex flex-col gap-5">
            <h2 className="font-heading text-base font-medium text-ink">{t('about.guide')}</h2>
            <div className="flex flex-col gap-[10px]">
              {faqs.map((item, index) => {
                const open = index === openFaq
                return (
                  <div key={item.question} className="rounded-card border border-line bg-surface p-5">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenFaq(open ? -1 : index)}
                      className="flex w-full items-center justify-between gap-[10px] text-left"
                    >
                      <span className="font-heading text-sm font-medium text-ink">{item.question}</span>
                      <ChevronRight
                        size={20}
                        aria-hidden="true"
                        className={`shrink-0 text-ink motion-safe:transition-transform motion-safe:duration-150 ${
                          open ? 'rotate-90' : 'rotate-0'
                        }`}
                      />
                    </button>
                    {/* ponytail: panel stays mounted; grid rows 0fr→1fr gives the slide without exit timers. */}
                    <div
                      aria-hidden={!open}
                      className={`grid motion-safe:transition-[grid-template-rows] motion-safe:duration-200 ${
                        open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                      }`}
                    >
                      <div
                        className={`min-h-0 overflow-hidden motion-safe:transition-opacity motion-safe:duration-200 ${
                          open ? 'opacity-100' : 'opacity-0'
                        }`}
                      >
                        <hr className="mt-[10px] border-t border-line" />
                        <p className="mt-[10px] font-heading text-xs font-medium leading-5 text-muted">
                          {item.answer}
                        </p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="flex flex-col gap-5">
            <h2 className="font-heading text-base font-medium text-ink">{t('about.how')}</h2>
            <div className="flex flex-col gap-[10px]">
              {steps.map((step) => (
                <div
                  key={step.number}
                  className="flex items-center gap-[10px] rounded-card border border-line bg-surface py-[15px] pr-5 pl-0"
                >
                  <span className="flex h-[35px] w-[35px] shrink-0 items-center justify-center rounded-l-none rounded-r-full bg-accent-soft font-heading text-sm font-bold text-ink">
                    {step.number}
                  </span>
                  <div className="flex flex-col gap-[5px]">
                    <p className="font-heading text-sm font-medium text-ink">{step.title}</p>
                    <p className="font-heading text-xs font-medium leading-5 text-muted">
                      {step.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-5">
            <h2 className="font-heading text-base font-medium text-ink">{t('about.preference')}</h2>
            <div className="flex flex-col gap-[10px] rounded-card border border-line bg-surface p-[15px]">
              <p className="font-heading text-sm font-medium text-ink">{t('about.routeApp')}</p>
              <div className="flex gap-[5px]" role="radiogroup" aria-label={t('about.routeApp')}>
                {(['inapp', 'external'] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={routeApp === value}
                    onClick={() => setRouteApp(value)}
                    className={`flex-1 rounded-control border px-[10px] py-[7px] font-heading text-sm font-medium ${
                      routeApp === value
                        ? 'border-line bg-accent-soft text-ink'
                        : 'border-line bg-surface-raised text-muted'
                    }`}
                  >
                    {value === 'inapp' ? t('about.routeInApp') : t('about.routeExternal')}
                  </button>
                ))}
              </div>
              <p className="font-heading text-xs font-medium text-muted">{t('about.routeAppHint')}</p>
            </div>
          </section>

          <section className="flex flex-col gap-[5px] text-center">
            <p className="font-heading text-xs font-medium text-muted">{t('about.attribution')}</p>
            <p className="whitespace-pre-line font-heading text-xs font-medium leading-[14px] text-muted">
              {t('about.credits')}
            </p>
          </section>
        </div>
        </div>
      </div>
      <BottomNav />
    </div>
  )
}
