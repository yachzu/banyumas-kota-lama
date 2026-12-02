// Two-note chime for the geofence notification. No asset, no dependency.
// Browsers block audio before the first user gesture; failing silently is
// the correct behaviour there — the card is still visible.
let context: AudioContext | null = null

export function playChime() {
  try {
    const AudioCtor = window.AudioContext
    if (!AudioCtor) return
    context = context || new AudioCtor()
    if (context.state === 'suspended') void context.resume()
    const now = context.currentTime
    for (const [frequency, start] of [
      [880, 0],
      [1174.66, 0.13],
    ]) {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0.15, now + start)
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + 0.18)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(now + start)
      oscillator.stop(now + start + 0.18)
    }
  } catch {
    // blocked or unsupported: stay silent
  }
}
