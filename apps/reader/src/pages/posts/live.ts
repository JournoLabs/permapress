import type { APIRoute } from 'astro'
import { isSeedUid } from '@permapress/imprint'
import { resolvePostLocation } from '../../lib/resolve'

export const prerender = false

/**
 * `/posts/live?post={uid}`, asked by the authoring app before it offers View page (0290): is this
 * post's page up, and at what path. Public facts only, so any origin may read it. Never cached: the
 * answer turns from no to yes seconds after a Publish, and asking must not cache the page's own
 * 404. A post segment always ends in `-` and eight hex characters, so no post can be named `live`.
 */
function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
    },
  })
}

export const GET: APIRoute = async ({ url }) => {
  const post = url.searchParams.get('post')?.trim() ?? ''
  if (!isSeedUid(post)) return json(400, { error: 'post must be a full seed uid.' })
  try {
    const path = await resolvePostLocation(post)
    return path ? json(200, { ready: true, path }) : json(404, { ready: false })
  } catch {
    // The indexer or a gateway failed; the app keeps asking.
    return json(503, { ready: false })
  }
}
