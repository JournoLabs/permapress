import type { Account, Wallet } from 'thirdweb/wallets'

export type WalletSyncDeps = {
  /** Resolves once the Seed client can take a wallet. */
  waitUntilReady: () => Promise<void>
  /** The wallet's ManagedAccount, or undefined when it has none. */
  findManagedAddress: (wallet: Wallet, account: Account) => Promise<string | undefined>
  /** Stops the publishes a previous wallet started. */
  stopPublishes: () => void
  /** Registers the wallet with Seed. */
  register: (input: { account: Account; wallet: Wallet; smartAddress?: string }) => Promise<void>
}

/**
 * Registers the connected wallet with Seed. The lookups before that take time, so a sync that a
 * sign-out or a later sync overtook registers nothing: it would put a signed-out wallet back, or
 * replace the newer one.
 */
export function createWalletSync(deps: WalletSyncDeps) {
  let latestRun = 0
  // Owned addresses of the wallet last synced; null until the first sync of a connection.
  let lastOwnedKey: string | null = null

  return {
    /**
     * `managed`: publishes go out from the wallet's ManagedAccount, so its address is looked up.
     * Never rejects: a failure is logged here, so callers need no catch.
     */
    async sync(wallet: Wallet, { managed }: { managed: boolean }): Promise<void> {
      try {
        const account = wallet.getAccount()
        if (!account) return
        const run = ++latestRun
        await deps.waitUntilReady()
        const managedAddress = managed ? await deps.findManagedAddress(wallet, account) : undefined
        if (run !== latestRun || wallet.getAccount()?.address !== account.address) return
        // Another wallet took over: publishes started for the previous one stop (their rows stay
        // for it to resume). Not on the first sync, where publishes restored from the DB need this
        // wallet, nor on a re-sync of the same wallet, which used to leave publishes in_progress.
        const ownedKey = [account.address, managedAddress]
          .filter((a): a is string => !!a)
          .map((a) => a.toLowerCase())
          .sort()
          .join(',')
        if (lastOwnedKey !== null && lastOwnedKey !== ownedKey) deps.stopPublishes()
        lastOwnedKey = ownedKey
        await deps.register({ account, wallet, smartAddress: managedAddress })
        // No executor install here: interactive publishing doesn't use the executor, and
        // enrollPublishAutomation installs it when auto-publish is turned on. Installing on
        // connect sent an unprompted transaction every connect (and needed gas on a twin).
      } catch (err) {
        console.warn('[walletSync] Failed to sync the wallet to Seed:', err)
      }
    },
    /** The wallet is no longer connected: a sync still waiting registers nothing. */
    disconnected(): void {
      latestRun++
      lastOwnedKey = null
    },
  }
}
