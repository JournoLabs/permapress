import { useCallback, useEffect, useState } from 'react'
import {
  PROBE_WINDOW_MS,
  UNREADABLE_ASKS,
  askHost,
  confirmedPageUrl,
  probeDelay,
  rememberPageUrl,
} from '~/helpers/publicPageProbe'
import { publicHostOrigin } from '~/helpers/publicHost'

export type PublicPage =
  | { state: 'waiting' }
  | { state: 'ready'; url: string }
  /** Asked for PROBE_WINDOW_MS and the host still has nothing. */
  | { state: 'late' }

type Args = {
  seedUid: string | null | undefined
  /** The address built locally (0182). Null: there is no page or no host, so nothing to ask. */
  url: string | null | undefined
  /** Published recently enough that the host may not have it yet. Older pages are assumed up. */
  recent: boolean
  /**
   * `url` is where the page will be, not a `/posts/…` address the host redirects. Another answer is
   * then the version before a rename or a move: link it, and keep asking until the host catches up.
   */
  exact?: boolean
}

const WAITING: PublicPage = { state: 'waiting' }

/**
 * Whether View page can be offered yet (0290). A recent page is asked about until the host serves
 * it, and then the host's path is used, since it knows the canonical home. Null when there is
 * nothing to link.
 */
export function usePublicPage({ seedUid, url, recent, exact = false }: Args): {
  page: PublicPage | null
  checkAgain: () => void
} {
  const ask = Boolean(url && seedUid && recent && publicHostOrigin && !confirmedPageUrl(url))
  // The answer names the address it is for, so another address never shows this one's.
  const [answered, setAnswered] = useState<{ url: string; page: PublicPage } | null>(null)
  const [round, setRound] = useState(0)

  useEffect(() => {
    if (!ask || !seedUid || !url || !publicHostOrigin) return
    const origin = publicHostOrigin
    const controller = new AbortController()
    const { signal } = controller
    let timer: ReturnType<typeof setTimeout> | undefined
    // The window opens with the first answer: a row waiting its turn hasn't asked yet.
    let started: number | null = null
    let found = false
    // Null once the host has given a readable answer: from then on a failed ask is only a failed ask.
    let unreadable: number | null = 0
    const show = (page: PublicPage) => {
      if (!signal.aborted) setAnswered({ url, page })
    }
    show(WAITING)

    const attempt = (n: number) => {
      timer = setTimeout(async () => {
        const answer = await askHost(origin, seedUid, signal).catch(() => null)
        // Aborted: the row or the editor went away.
        if (!answer || signal.aborted) return
        started ??= Date.now()
        const last = Date.now() - started + probeDelay(n + 1) > PROBE_WINDOW_MS
        if (answer.kind !== 'unreadable') unreadable = null
        else if (unreadable !== null && ++unreadable >= UNREADABLE_ASKS) {
          show({ state: 'ready', url })
          return
        }
        if (answer.kind === 'ready') {
          found = true
          const settled = !exact || answer.url === url || last
          if (settled) rememberPageUrl(url, answer.url)
          show({ state: 'ready', url: answer.url })
          if (settled) return
        } else if (last) {
          if (!found) show({ state: 'late' })
          return
        }
        attempt(n + 1)
      }, probeDelay(n))
    }
    attempt(0)

    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [ask, seedUid, url, exact, round])

  const checkAgain = useCallback(() => setRound((r) => r + 1), [])

  if (!url || !seedUid) return { page: null, checkAgain }
  const known = confirmedPageUrl(url)
  if (known) return { page: { state: 'ready', url: known }, checkAgain }
  if (!ask) return { page: { state: 'ready', url }, checkAgain }
  return { page: answered?.url === url ? answered.page : WAITING, checkAgain }
}
