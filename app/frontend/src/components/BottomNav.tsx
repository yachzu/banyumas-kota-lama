import { Link, useLocation } from 'react-router-dom'
import { useI18n } from '../i18n'

const items = [
  { path: '/', icon: '/assets/icons/home.svg', key: 'nav.beranda' },
  { path: '/peta', icon: '/assets/icons/map.svg', key: 'nav.peta' },
  { path: '/scan', icon: '/assets/icons/scan.svg', key: 'nav.scan' },
  { path: '/spot', icon: '/assets/icons/spot.svg', key: 'nav.spot' },
  { path: '/tentang', icon: '/assets/icons/about.svg', key: 'nav.tentang' },
]

export function BottomNav() {
  const { pathname } = useLocation()
  const { t } = useI18n()

  return (
    <nav className="sticky bottom-0 z-10 grid grid-cols-5 border-t border-line bg-surface">
      {items.map((item) => {
        const active = pathname === item.path || (item.path === '/' && pathname.startsWith('/poi/'))
        return (
          <Link
            key={item.path}
            to={item.path}
            className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs ${
              active ? 'text-accent' : 'text-muted'
            }`}
          >
            <img src={item.icon} alt="" className="h-6 w-6" />
            <span>{t(item.key)}</span>
          </Link>
        )
      })}
    </nav>
  )
}
