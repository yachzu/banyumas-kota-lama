import { House, Info, Map, MapPinned, ScanLine } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useI18n } from '../i18n'

const items = [
  { path: '/home', icon: House, key: 'nav.beranda' },
  { path: '/map', icon: Map, key: 'nav.peta' },
  { path: '/scan', icon: ScanLine, key: 'nav.scan' },
  { path: '/spot', icon: MapPinned, key: 'nav.spot' },
  { path: '/about', icon: Info, key: 'nav.tentang' },
]

export function BottomNav() {
  const { pathname } = useLocation()
  const { t } = useI18n()

  return (
    <nav className="sticky bottom-0 z-10 grid grid-cols-5 border-t border-line bg-surface">
      {items.map((item) => {
        const Icon = item.icon
        const active =
          pathname === item.path || (item.path === '/home' && pathname.startsWith('/poi/'))

        return (
          <Link
            key={item.path}
            to={item.path}
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs transition-colors duration-150 ${
              active ? 'text-accent' : 'text-ink'
            }`}
          >
            <Icon size={24} strokeWidth={2} aria-hidden="true" />
            <span>{t(item.key)}</span>
          </Link>
        )
      })}
    </nav>
  )
}
