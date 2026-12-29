import { useCallback, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

/**
 * One create for a list page: its header button and its empty state share it, so a second click
 * while the first create runs does nothing. On success it opens the new item and calls `onOpened`;
 * on failure it keeps the author-facing `failure` sentence for the page to show, and logs the error.
 * Seed's `createItem` doesn't reject: it resolves to nothing, which is a failure here too.
 */
export function useCreateAndOpen(
  create: () => Promise<{ seedLocalId: string } | undefined>,
  pathOf: (seedLocalId: string) => string,
  failure: string,
  onOpened?: () => void,
): { start: () => void; isCreating: boolean; error: string | null } {
  const navigate = useNavigate()
  const running = useRef(false)
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const start = useCallback(() => {
    if (running.current) return
    running.current = true
    setIsCreating(true)
    setError(null)
    void (async () => {
      try {
        const created = await create()
        if (!created) throw new Error('The create returned no item')
        navigate(pathOf(created.seedLocalId))
        onOpened?.()
      } catch (err) {
        console.warn('Create failed', err)
        setError(failure)
      } finally {
        running.current = false
        setIsCreating(false)
      }
    })()
  }, [create, pathOf, failure, onOpened, navigate])

  return { start, isCreating, error }
}
