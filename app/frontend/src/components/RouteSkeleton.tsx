import { useI18n } from '../i18n'
import { BottomNav } from './BottomNav'
import { Sk } from './Skeleton'

// Route-level fallbacks mirror the real page chrome so nothing shifts when the
// lazy chunk (Map ~170 KB, Scan ~370 KB) finishes loading.

export function MapSkeleton() {
  const { t } = useI18n()
  return (
    <div
      role="status"
      aria-label={t('common.loading')}
      className="flex h-dvh flex-col overflow-hidden bg-surface"
    >
      <div className="relative min-h-0 flex-1 overflow-hidden bg-surface-raised">
        <span className="sr-only">{t('common.loading')}</span>
        <div className="absolute inset-x-[15px] top-[15px]">
          <Sk className="h-[50px] w-full rounded-[16px] bg-surface" />
        </div>
        <div className="absolute left-[22%] top-[32%]">
          <Sk className="h-[32px] w-[22px] rounded-full" />
        </div>
        <div className="absolute right-[26%] top-[45%]">
          <Sk className="h-[32px] w-[22px] rounded-full" />
        </div>
        <div className="absolute left-[42%] top-[62%]">
          <Sk className="h-[32px] w-[22px] rounded-full" />
        </div>
      </div>
      <BottomNav />
    </div>
  )
}

export function ScanSkeleton() {
  const { t } = useI18n()
  return (
    <div
      role="status"
      aria-label={t('common.loading')}
      className="relative h-dvh overflow-hidden bg-[#1C1C1C]"
    >
      <span className="sr-only">{t('common.loading')}</span>
      <div className="pointer-events-none absolute inset-0 grid place-items-center">
        <div className="relative h-64 w-64">
          <div className="h-full w-full rounded-[24px] border border-white/15 bg-white/5 motion-safe:animate-pulse" />
          <span className="absolute inset-x-8 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-white/25" />
        </div>
      </div>
      <div className="absolute right-[30px] top-[30px] h-6 w-6 rounded-full bg-white/20" />
      <div className="absolute inset-x-0 bottom-[73px] flex justify-center px-6">
        <div className="h-[12px] w-[180px] rounded-full bg-white/20" />
      </div>
    </div>
  )
}

export function DetailSkeleton() {
  const { t } = useI18n()
  return (
    <div
      role="status"
      aria-label={t('common.loading')}
      data-testid="detail-skeleton"
      className="flex h-dvh w-full flex-col overflow-hidden bg-surface-raised"
    >
      <span className="sr-only">{t('common.loading')}</span>
      <div className="mx-auto flex min-h-0 w-full max-w-[800px] flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-hidden">
          <div className="flex min-h-full flex-col gap-5">
            <div
              className="relative shrink-0 bg-surface-raised"
              style={{ height: 300, borderRadius: '0 0 32px 32px' }}
            >
              <div
                className="absolute inset-x-0 top-0 flex items-start justify-between px-[15px] pt-[15px]"
                style={{ height: 68 }}
              >
                <Sk className="h-[38px] w-[38px] rounded-full bg-white/60" />
                <div className="flex items-center gap-[5px] pt-[15px]">
                  <Sk className="h-[7px] w-[7px] rounded-full bg-white/60" />
                  <Sk className="h-[7px] w-[7px] rounded-full bg-white/60" />
                  <Sk className="h-[7px] w-[7px] rounded-full bg-white/60" />
                </div>
              </div>
              <div className="absolute inset-x-0 bottom-0 px-5 pb-5">
                <Sk className="h-[14px] w-[110px]" />
                <Sk className="mt-[6px] h-[18px] w-[220px]" />
                <div className="mt-[8px] flex items-center gap-[10px]">
                  <Sk className="h-[14px] w-[58px]" />
                  <Sk className="h-[14px] w-[58px]" />
                  <Sk className="h-[14px] w-[40px]" />
                </div>
              </div>
            </div>

            <div className="flex shrink-0 justify-center px-[15px]">
              <Sk className="h-[100px] w-full rounded-[32px]" />
            </div>

            <div className="flex flex-1 flex-col overflow-hidden rounded-t-[32px] border-x border-t border-line bg-surface">
              <div className="flex border-b border-line" style={{ height: 45 }}>
                <div className="flex flex-1 items-center justify-center">
                  <Sk className="h-[24px] w-[24px]" />
                </div>
                <div className="flex flex-1 items-center justify-center">
                  <Sk className="h-[24px] w-[24px]" />
                </div>
                <div className="flex flex-1 items-center justify-center">
                  <Sk className="h-[24px] w-[24px]" />
                </div>
              </div>
              <div className="flex flex-col gap-[10px] px-5 py-5">
                <Sk className="h-[14px] w-full" />
                <Sk className="h-[14px] w-full" />
                <Sk className="h-[14px] w-[92%]" />
                <Sk className="h-[14px] w-[96%]" />
                <Sk className="h-[14px] w-[58%]" />
              </div>
              <div className="flex justify-center px-[10px] pb-5 pt-[10px]">
                <Sk className="h-[42px] w-[230px] rounded-xl" />
              </div>
            </div>
          </div>
        </div>
      </div>
      <BottomNav />
    </div>
  )
}
