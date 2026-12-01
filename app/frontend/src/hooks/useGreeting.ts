import { useLayoutEffect, useState } from 'react'
import { greetingFor, jakartaMinutes, sunTimes } from '../utils/sun'

export function useGreeting() {
  const [timestamp, setTimestamp] = useState(0)

  useLayoutEffect(() => {
    const update = () => setTimestamp(Date.now())
    update()
    const timer = setInterval(update, 60_000)
    return () => clearInterval(timer)
  }, [])

  const now = new Date(timestamp)
  return greetingFor(jakartaMinutes(now), sunTimes(now))
}
