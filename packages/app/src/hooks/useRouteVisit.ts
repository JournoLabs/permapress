import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * A React key for a page that several routes share: a new one for every route, so the page starts
 * again and whatever was still being read for the last route answers a page that is gone. A page
 * that moves its own URL calls `keepFor(route)` first and stays as it is.
 */
export function useRouteVisit(route: string): { visit: number; keepFor: (route: string) => void } {
  const [last, setLast] = useState({ route, visit: 0 })
  const kept = useRef<string | null>(null)
  let current = last
  if (last.route !== route) {
    current = { route, visit: kept.current === route ? last.visit : last.visit + 1 }
    setLast(current)
  }
  // After the commit: a render can run twice, or be thrown away.
  useEffect(() => {
    kept.current = null
  }, [route])
  const keepFor = useCallback((next: string) => {
    kept.current = next
  }, [])
  return { visit: current.visit, keepFor }
}
