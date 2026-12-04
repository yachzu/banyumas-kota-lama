import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { isOnboarded } from '../utils/onboarding'

// First visit from a QR deep link still gets onboarding. The target is kept
// in router state so OnboardingPage can continue to it.
export function OnboardingGate({ children }: { children: ReactNode }) {
  const location = useLocation()
  if (!isOnboarded()) {
    return (
      <Navigate
        to="/onboarding"
        replace
        state={{ from: location.pathname + location.search }}
      />
    )
  }
  return children
}
