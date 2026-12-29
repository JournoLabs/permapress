import type { AuthorizePublish } from '@seedprotocol/publish'
import { capabilityNames } from '~/helpers/apiCapabilities'
import { fetchApiVersion, requestPublishPass } from '~/helpers/billingApi'
import { ApiError, isBillingEnabled } from '~/helpers/permapressApi'
import { isDesktopRuntime } from '~/platform/runtimeEnv'

/**
 * A web publish uploads through our gateway, which counts it against the account's allowance (0354).
 * This asks permapress-api for the pass the upload goes out with, before anything is spent.
 */

const SIGN_IN = 'Sign in to publish. Nothing was uploaded.'
const UNCHECKED = 'We couldn’t check your publishing allowance, so nothing was uploaded. Try again.'

type EnsureSession = () => Promise<string | null>
let ensureSession: EnsureSession | null = null

/** The billing provider registers its `ensureSession`; the return value unregisters it. */
export function setPublishSession(ensure: EnsureSession): () => void {
  ensureSession = ensure
  return () => {
    if (ensureSession === ensure) ensureSession = null
  }
}

/**
 * What this publish's uploads will count for, or undefined when they can't be estimated.
 * `chargedBytes` has each upload at no less than the least one counts for; a post with images makes two.
 */
async function uploadBytes(request: Parameters<AuthorizePublish>[0]): Promise<number | undefined> {
  try {
    const { arweave, upload } = await request.getEstimate()
    const bytes = arweave?.chargedBytes ?? upload?.uploadBytes
    return bytes === undefined ? undefined : Math.ceil(bytes)
  } catch {
    return undefined
  }
}

/**
 * Seed's hook, set once in `initPublish`. What it throws is what the author reads. Desktop uploads
 * straight to the gateway, and Turbo is paid by the author, so neither needs a pass.
 */
export const authorizePublish: AuthorizePublish = async (request) => {
  if (isDesktopRuntime() || !isBillingEnabled()) return true
  if (request.payment.storage.uploadTo === 'turbo') return true
  try {
    // Read each time, not once per page: a tab may stay open past the day the allowance starts.
    // Read before signing in, so nobody signs for a limit that is off.
    if (!capabilityNames(await fetchApiVersion()).has('publish-allowance')) return true
    const bytes = await uploadBytes(request)
    if (bytes === 0) return true
    const token = await ensureSession?.()
    if (!token) throw new ApiError(SIGN_IN, 401)
    const pass = await requestPublishPass(token, bytes)
    return pass === null ? true : { token: pass }
  } catch (err) {
    if (err instanceof ApiError && err.status === 403) throw err
    if (err instanceof ApiError && err.status === 401) throw new Error(SIGN_IN)
    console.warn('No upload pass', err)
    throw new Error(UNCHECKED)
  }
}
