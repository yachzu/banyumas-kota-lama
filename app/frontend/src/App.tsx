import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { DesignOverlay } from './components/DesignOverlay'
import { DevStatePanel } from './components/DevStatePanel'
import { GeofenceToast } from './components/GeofenceToast'
import { OnboardingGate } from './components/OnboardingGate'
import { MapSkeleton, ScanSkeleton } from './components/RouteSkeleton'
import { AboutPage } from './pages/AboutPage'
import { HomePage } from './pages/HomePage'
import { OnboardingPage } from './pages/OnboardingPage'
import { PoiDetailPage } from './pages/PoiDetailPage'
import { SpotPage } from './pages/SpotPage'

const MapPage = lazy(() => import('./pages/MapPage').then((m) => ({ default: m.MapPage })))
const ScanPage = lazy(() => import('./pages/ScanPage').then((m) => ({ default: m.ScanPage })))

// The fallback mirrors the destination page so the lazy chunk never swaps a
// blank screen for a full layout.
export default function App() {
  return (
    <div className="min-h-dvh w-full bg-surface">
      <DesignOverlay />
      <DevStatePanel />
      <GeofenceToast />
      <Routes>
        <Route path="/" element={<Navigate to="/onboarding" replace />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route element={<OnboardingGate><Outlet /></OnboardingGate>}>
          <Route path="/home" element={<HomePage />} />
          <Route
            path="/map"
            element={
              <Suspense fallback={<MapSkeleton />}>
                <MapPage />
              </Suspense>
            }
          />
          <Route
            path="/scan"
            element={
              <Suspense fallback={<ScanSkeleton />}>
                <ScanPage />
              </Suspense>
            }
          />
          <Route path="/spot" element={<SpotPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/poi/:identifier" element={<PoiDetailPage />} />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Route>
      </Routes>
    </div>
  )
}
