import { Bell } from 'lucide-react'

export function NotificationCard({ text, leaving }: { text: string; leaving?: boolean }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[15px] z-40 mx-auto w-full max-w-[402px] px-[20px]">
      <div
        role="status"
        className={`flex min-h-[56px] items-center gap-[15px] rounded-[16px] border border-line bg-surface px-[15px] py-[10px] shadow-lg ${
          leaving ? 'animate-notice-out' : 'animate-notice-in'
        }`}
      >
        <Bell size={24} strokeWidth={2} className="shrink-0 text-ink" aria-hidden="true" />
        <p className="font-heading text-sm font-medium text-ink">{text}</p>
      </div>
    </div>
  )
}
