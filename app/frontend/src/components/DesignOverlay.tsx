// Dev-only overlay: shows the FigCraft-exported reference on top of the page.
// Enable with ?design=1 in the URL. It is pointer-events-none and never shipped
// into the production interaction layer.
const enabledByUrl = () =>
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('design') === '1'

export function DesignOverlay() {
  if (!import.meta.env.DEV || !enabledByUrl()) return null

  return (
    <div className="pointer-events-none fixed inset-0 z-[999] mx-auto flex justify-center opacity-40 mix-blend-multiply">
      <img src="/dev/onboarding-reference.svg" alt="Design reference overlay" className="h-full w-full max-w-[402px]" />
    </div>
  )
}
