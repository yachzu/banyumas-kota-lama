import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { DesignOverlay } from './components/DesignOverlay'
import { GeofenceToast } from './components/GeofenceToast'
import { AboutPage } from './pages/AboutPage'
import { HomePage } from './pages/HomePage'
import { OnboardingPage } from './pages/OnboardingPage'
import { PoiDetailPage } from './pages/PoiDetailPage'
import { SpotPage } from './pages/SpotPage'

const MapPage = lazy(() => import('./pages/MapPage').then((m) => ({ default: m.MapPage })))
const ScanPage = lazy(() => import('./pages/ScanPage').then((m) => ({ default: m.ScanPage })))

export default function App() {
  return (
    <div className="min-h-dvh w-full bg-surface">
      <DesignOverlay />
      <GeofenceToast />
      <Suspense fallback={<div className="p-6 text-sm text-muted">Memuat…</div>}>
        <Routes>
          <Route
            path="/"
            element={
              localStorage.getItem('onboarded') === 'true'
                ? <HomePage />
                : <Navigate to="/onboarding" replace />
            }
          />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/peta" element={<MapPage />} />
          <Route path="/scan" element={<ScanPage />} />
          <Route path="/spot" element={<SpotPage />} />
          <Route path="/tentang" element={<AboutPage />} />
          <Route path="/poi/:identifier" element={<PoiDetailPage />} />
        </Routes>
      </Suspense>
    </div>
  )
}
