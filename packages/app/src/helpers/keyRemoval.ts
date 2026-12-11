import type { KeyToRemove } from '~/helpers/autoPublishApi'
import { formatPublishFailureMessage } from '~/helpers/formatPublishFailureMessage'
import { ApiError } from '~/helpers/permapressApi'

/**
 * Removing a key PermaPress no longer uses from the owner's account (0301). The wallet step is
 * Seed's; the server then reads the chain and closes the record only when the key is gone.
 */
export type RemovalDeps = {
  revoke(k: KeyToRemove): Promise<void>
  check(id: number): Promise<{ closed: boolean }>
}

export type RemovalOutcome = { kind: 'done' } | { kind: 'failed'; message: string } | { kind: 'unconfirmed' }

type RevokeSdk = {
  revokePublishAutomation(p: {
    managedAddress: string
    sessionKeyAddress: string
    authorizationUid: string
  }): Promise<void>
  removeAutomationSessionKey(p: { managedAddress: string; sessionKeyAddress: string }): Promise<void>
  /** Unrevoked PublishAuthorizations the managed account attested for the key, from the EAS indexer. */
  liveAuthorizationUids(p: { managedAddress: string; sessionKeyAddress: string }): Promise<string[]>
  revokeAuthorization(uid: string): Promise<void>
}

/**
 * Seed's whole disconnect when the key was authorized; only the session key when it wasn't. Then
 * every other live authorization the account made for the key, as the indexer lists it: a record
 * reopened after a tab put the key back has no uid, but that tab attested one (0301). Those are
 * revoked best-effort. Without the key they can't publish, and the key being gone is what closes
 * the record.
 */
export async function revokeFor(k: KeyToRemove, sdk: RevokeSdk): Promise<void> {
  const { managedAddress, sessionKeyAddress, authorizationUid } = k
  if (authorizationUid) {
    await sdk.revokePublishAutomation({ managedAddress, sessionKeyAddress, authorizationUid })
  } else {
    await sdk.removeAutomationSessionKey({ managedAddress, sessionKeyAddress })
  }
  let live: string[]
  try {
    live = await sdk.liveAuthorizationUids({ managedAddress, sessionKeyAddress })
  } catch (err) {
    console.warn('keyRemoval: could not list live authorizations for the removed key', err)
    return
  }
  const revoked = authorizationUid?.toLowerCase()
  for (const uid of live) {
    if (uid.toLowerCase() === revoked) continue
    try {
      await sdk.revokeAuthorization(uid)
    } catch (err) {
      console.warn(`keyRemoval: revoking authorization ${uid} failed; it stays live until it expires`, err)
    }
  }
}

/** Seed's calls behind `revokeFor`, signed by the connected managed account as Seed's disconnect is. */
export async function loadRevokeSdk(): Promise<RevokeSdk> {
  const [thirdweb, publish, eas] = await Promise.all([
    import('@seedprotocol/publish/thirdweb'),
    import('@seedprotocol/publish'),
    import('@seedprotocol/eas'),
  ])
  return {
    revokePublishAutomation: (p) => thirdweb.revokePublishAutomation(p),
    removeAutomationSessionKey: (p) => thirdweb.removeAutomationSessionKey(p),
    liveAuthorizationUids: async ({ managedAddress, sessionKeyAddress }) => {
      const rows = await eas.getPublishAuthorizationFromEas({
        identities: [managedAddress],
        sessionKeys: [sessionKeyAddress],
        excludeRevoked: true,
      })
      return rows.map((row) => row.id)
    },
    revokeAuthorization: async (uid) => {
      const managedWallet = thirdweb.getManagedAccountWallet()
      await managedWallet.autoConnect({ client: thirdweb.getClient(), chain: thirdweb.getPublishThirdwebChain() })
      const account = managedWallet.getAccount()
      if (!account) throw new Error('Could not connect the managed publishing account.')
      await publish.revokePublishAuthorization({
        wallet: thirdweb.fromThirdwebAccount(account, { kind: 'smart' }),
        uid,
      })
    },
  }
}

const STILL_THERE = 'Your wallet sent the removal, but the key is still on your account. Try again.'

/**
 * Each key in turn: the wallet step, then the server's check, even after a failed wallet step,
 * since the key may already be gone. Stops at the first key that is still on the account.
 */
export async function removeKeys(keys: KeyToRemove[], deps: RemovalDeps): Promise<RemovalOutcome> {
  for (const k of keys) {
    let walletError: unknown = null
    try {
      await deps.revoke(k)
    } catch (err) {
      walletError = err ?? new Error('The wallet step failed.')
    }
    let closed: boolean
    try {
      ;({ closed } = await deps.check(k.id))
    } catch (err) {
      if (walletError) return { kind: 'failed', message: formatPublishFailureMessage(walletError) }
      if (err instanceof ApiError && err.status === 503) return { kind: 'unconfirmed' }
      return { kind: 'failed', message: formatPublishFailureMessage(err) }
    }
    if (closed) continue
    return {
      kind: 'failed',
      message: walletError ? formatPublishFailureMessage(walletError) : STILL_THERE,
    }
  }
  return { kind: 'done' }
}

const shortAddress = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`

function latestExpiry(keys: KeyToRemove[]): string | null {
  if (keys.some((k) => k.expiresAt == null)) return null
  const latest = Math.max(...keys.map((k) => Date.parse(k.expiresAt as string)))
  return new Date(latest).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/**
 * The band's words (0301). `connectedManaged` is undefined until the connected managed account
 * resolves and null when none is connected; the button shows only when it is the account that
 * holds the key.
 */
export function keyRemovalCopy(
  keys: KeyToRemove[],
  connectedManaged: string | null | undefined,
): { heading: string; body: string; account: string | null; canRemove: boolean } {
  const date = latestExpiry(keys)
  const until = date ? `Until you remove it, or until it expires on ${date},` : 'Until you remove it,'
  const body = `PermaPress no longer uses the Auto-publish key it added to your account. ${until} it can publish as you. It can’t move funds. Your wallet asks you to approve the removal.`
  const holder = keys.find(
    (k) => connectedManaged != null && k.managedAddress.toLowerCase() !== connectedManaged.toLowerCase(),
  )
  let account: string | null = null
  if (holder) {
    account = `This key is on account ${shortAddress(holder.managedAddress)}. Sign in with the wallet that owns that account to remove it.`
  } else if (connectedManaged === null && keys.length > 0) {
    account = `Sign in with the wallet that owns account ${shortAddress(keys[0].managedAddress)} to remove this key.`
  }
  return {
    heading: 'Remove PermaPress’s old Auto-publish key',
    body,
    account,
    canRemove: connectedManaged != null && !holder,
  }
}

export function outcomeLine(o: RemovalOutcome): string {
  if (o.kind === 'done') return 'The old key is off your account.'
  if (o.kind === 'unconfirmed') {
    return 'Your wallet removed the key. PermaPress will confirm it the next time you open the app.'
  }
  return o.message
}
