import { isDesktopRuntime } from '~/platform/runtimeEnv'

type LogRocketModule = typeof import('logrocket')
// `export =` module: its type is the SDK itself; only the dynamic import's value has `default`.
type LogRocketSdk = LogRocketModule

let client: LogRocketSdk | null = null
let initPromise: Promise<LogRocketSdk | null> | null = null

/** Staging-only session replay. Enable with `VITE_LOGROCKET_APP_ID` (web). Desktop never records. */
export function getLogRocketAppId(): string | null {
  if (isDesktopRuntime()) return null
  const id = (import.meta.env.VITE_LOGROCKET_APP_ID as string | undefined)?.trim()
  return id || null
}

export function isLogRocketEnabled(): boolean {
  return getLogRocketAppId() !== null
}

/**
 * Call as early as possible on the page. No-ops when the app ID is unset (production)
 * or when running in Electron.
 */
export async function initLogRocket(): Promise<void> {
  const appId = getLogRocketAppId()
  if (!appId) return

  if (!initPromise) {
    initPromise = (async () => {
      const { default: LogRocket } = await import('logrocket')
      LogRocket.init(appId, {
        dom: {
          inputSanitizer: true,
        },
        network: {
          requestSanitizer: (request) => {
            const url = request.url.toLowerCase()
            // Auth / invite tokens — omit pair; keep other requests for staging debug.
            if (
              url.includes('/api/auth') ||
              url.includes('/api/beta') ||
              url.includes('wallettoken') ||
              url.includes('inapppublish')
            ) {
              return null
            }

            const headers = { ...request.headers }
            for (const key of Object.keys(headers)) {
              const lower = key.toLowerCase()
              if (
                lower === 'authorization' ||
                lower === 'cookie' ||
                lower.includes('token') ||
                lower.includes('secret')
              ) {
                headers[key] = '[Redacted]'
              }
            }
            request.headers = headers
            return request
          },
          responseSanitizer: (response) => {
            // Drop bodies; keep status/timing for debugging failed calls.
            delete response.body
            return response
          },
        },
      })
      client = LogRocket
      return client
    })().catch((err) => {
      console.warn('[logrocket] init failed', err)
      initPromise = null
      return null
    })
  }

  await initPromise
}

/**
 * Associate the active wallet with the current LogRocket session (staging only). Waits for an
 * init still loading the SDK: AutoConnect can restore the wallet first.
 */
export async function identifyLogRocketUser(
  uid: string,
  traits?: Record<string, string | number | boolean>,
): Promise<void> {
  if (!uid) return
  const sdk = client ?? (await initPromise)
  if (!sdk) return
  try {
    sdk.identify(uid, traits)
  } catch (err) {
    console.warn('[logrocket] identify failed', err)
  }
}
