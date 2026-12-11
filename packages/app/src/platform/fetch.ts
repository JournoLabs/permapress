import { apiResponse, isBillingEnabled } from '~/helpers/permapressApi'

/**
 * Bring-in's page fetch. Desktop: the main process's `fetch-text` IPC. Web: permapress-api's
 * `/api/fetch-text`, signed in (0235), through the Vercel function in deployed web. With billing
 * off there is no session to send, and the request goes to the Vite dev and preview servers'
 * own `/api/fetch-text`, which needs none.
 */

/** True where the fetch needs the author's signed-in session: web with permapress-api configured. */
export function fetchTextNeedsSession(): boolean {
  if (typeof window !== 'undefined' && window.desktop) return false
  return isBillingEnabled()
}

function fetchTextPath(url: string): string {
  return `/api/fetch-text?url=${encodeURIComponent(url)}`
}

export async function fetchText(url: string, token?: string): Promise<string> {
  if (typeof window !== 'undefined' && window.desktop) {
    return window.desktop.fetchText(url)
  }

  if (token) {
    const response = await apiResponse(fetchTextPath(url), { token, what: 'Page fetch' })
    return response.text()
  }

  const response = await fetch(fetchTextPath(url))
  if (!response.ok) {
    throw new Error(`Failed to fetch: ${response.status} ${response.statusText}`)
  }
  return response.text()
}
