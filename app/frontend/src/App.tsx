import { Link, Route, Routes, useLocation } from 'react-router-dom'
import { BottomNav } from './components/BottomNav'
import { useI18n } from './i18n'
import { PoiDetailPage } from './pages/PoiDetailPage'

function Placeholder() {
  const { pathname } = useLocation()
  const { t } = useI18n()
  const key =
    pathname === '/peta' ? 'nav.peta'
      : pathname === '/scan' ? 'nav.scan'
        : pathname === '/spot' ? 'nav.spot'
          : pathname === '/tentang' ? 'nav.tentang'
            : 'nav.beranda'

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <div className="flex-1 p-6">
        <h1 className="font-heading text-2xl font-semibold">{t(key)}</h1>
        <p className="mt-2 text-sm text-muted">Halaman ini menyusul.</p>
        <Link to="/poi/kota-lama-banyumas" className="mt-4 inline-block text-sm text-accent underline">
          Buka contoh Detail Situs
        </Link>
      </div>
      <BottomNav />
    </div>
  )
}

export default function App() {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-[402px] bg-surface">
      <Routes>
        <Route path="/poi/:identifier" element={<PoiDetailPage />} />
        <Route path="*" element={<Placeholder />} />
      </Routes>
    </div>
  )
}
