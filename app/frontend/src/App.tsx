import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { DesignOverlay } from './components/DesignOverlay'
import { GeofenceToast } from './components/GeofenceToast'
import { OnboardingGate } from './components/OnboardingGate'
import { AboutPage } from './pages/AboutPage'
import { HomePage } from './pages/HomePage'
import { OnboardingPage } from './pages/OnboardingPage'
import { PoiDetailPage } from './pages/PoiDetailPage'
import { SpotPage } from './pages/SpotPage'
import { useI18n } from './i18n'

const MapPage = lazy(() => import('./pages/MapPage').then((m) => ({ default: m.MapPage })))
const ScanPage = lazy(() => import('./pages/ScanPage').then((m) => ({ default: m.ScanPage })))

export default function App() {
  const { t } = useI18n()
  return (
    <div className="min-h-dvh w-full bg-surface">
      <DesignOverlay />
      <GeofenceToast />
      <Suspense fallback={<div className="p-6 text-sm text-muted">{t('common.loading')}</div>}>
        <Routes>
          <Route path="/" element={<Navigate to="/onboarding" replace />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/home" element={<HomePage />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/scan" element={<ScanPage />} />
          <Route path="/spot" element={<SpotPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route
            path="/poi/:identifier"
            element={
              <OnboardingGate>
                <PoiDetailPage />
              </OnboardingGate>
            }
          />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
      </Suspense>
    </div>
  )
}
