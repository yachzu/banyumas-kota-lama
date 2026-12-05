// Shared skeleton block: one colour/radius for every loading placeholder.
export function Sk({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-[6px] bg-[#D8DFDC] motion-safe:animate-pulse ${className}`}
    />
  )
}
