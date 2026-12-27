import { useCallback, useEffect, useRef, useState } from 'react'
import { checkFeedLink, getFeedLink, openFeedLink, type FeedLink } from '~/helpers/feedLinkApi'
import { errorMessage } from '~/hooks/useFeedMapStatus'

const POLL_MS = 2_500
/** The address can still be being typed. */
const SETTLE_MS = 600

/**
 * A feed's link back (0345): read once for a feed and publication, and again while a check runs.
 * Reads use the session there is; only Check asks for one.
 */
export function useFeedLink({
  feedUrl,
  publicationSeedUid,
  enabled,
  token,
  ensureSession,
}: {
  feedUrl: string
  /** Empty while the publication isn't published. */
  publicationSeedUid: string
  enabled: boolean
  token: string | null
  ensureSession: () => Promise<string | null>
}) {
  const url = feedUrl.trim()
  const key = enabled && token && url && publicationSeedUid ? `${publicationSeedUid} ${url}` : null
  const [held, setHeld] = useState<{ key: string; link: FeedLink | null; error: string | null } | null>(null)
  const [pressed, setPressed] = useState(false)
  const keyRef = useRef(key)
  keyRef.current = key
  const tokenRef = useRef(token)
  tokenRef.current = token

  /** Keeps an answer only while the page still asks about the same feed and publication. */
  const run = useCallback(async (
    read: (token: string) => Promise<FeedLink>,
    session: string | null,
    asked = keyRef.current,
  ) => {
    if (!asked || !session || keyRef.current !== asked) return
    try {
      const link = await read(session)
      if (keyRef.current === asked) setHeld({ key: asked, link, error: null })
    } catch (err) {
      if (keyRef.current !== asked) return
      setHeld((prev) => ({ key: asked, link: prev?.key === asked ? prev.link : null, error: errorMessage(err) }))
    }
  }, [])

  const reload = useCallback(
    () => run((t) => openFeedLink(t, { feedUrl: url, publicationSeedUid }), tokenRef.current),
    [publicationSeedUid, run, url],
  )
  useEffect(() => {
    if (!key) return
    const timer = window.setTimeout(() => void reload(), SETTLE_MS)
    return () => window.clearTimeout(timer)
  }, [key, reload])

  const current = held && held.key === key ? held : null
  const link = current?.link ?? null
  const checking = pressed || link?.state === 'checking'

  // Each answer schedules the next read, until the check has ended.
  useEffect(() => {
    if (link?.state !== 'checking') return
    const timer = window.setTimeout(() => void run((t) => getFeedLink(t, link.id), tokenRef.current), POLL_MS)
    return () => window.clearTimeout(timer)
  }, [current, link, run])

  const check = useCallback(async () => {
    if (!link) return
    // Signing in can take a while, and the address can change meanwhile.
    const asked = keyRef.current
    setPressed(true)
    try {
      await run((t) => checkFeedLink(t, link.id), await ensureSession(), asked)
    } finally {
      setPressed(false)
    }
  }, [ensureSession, link, run])

  return { link, error: current?.error ?? null, checking, check, reload }
}
