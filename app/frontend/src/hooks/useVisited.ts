import { useEffect, useState } from 'react'
import { getVisited, subscribeVisits } from '../utils/visits'

export function useVisited() {
  const [visited, setVisited] = useState(getVisited)
  useEffect(() => {
    const unsubscribe = subscribeVisits(() => setVisited(getVisited()))
    return () => {
      unsubscribe()
    }
  }, [])
  return visited
}
