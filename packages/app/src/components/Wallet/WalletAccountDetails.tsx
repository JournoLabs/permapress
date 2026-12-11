import { FC, Suspense, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useWalletAccountAddresses } from '~/hooks/useWalletAccountAddresses'
import { AddressRow } from '~/components/Wallet/AddressRow'
import { cn } from '~/lib/utils'
import { appChainProfile } from '~/helpers/chain'
import { TwinFundAccounts } from '~/twin'

/** Wallet addresses for Settings; the module contract row is behind an Advanced disclosure. */
export const WalletAccountDetails: FC = () => {
  const {
    adminAddress,
    executionAddress,
    accountsDiverged,
    smartAccountAddress,
    smartAccountDeployed,
    moduleContractAddress,
    walletIsAccountAdmin,
    accountAdminStatusLoading,
    accountAdminStatusError,
    factoryConfigured,
    loading,
    error,
  } = useWalletAccountAddresses()

  const [advancedOpen, setAdvancedOpen] = useState(false)

  const connected = Boolean(executionAddress)

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-2">
        Publishing uses your smart account contract on {appChainProfile.name}. With a smart or modular
        wallet, your personal admin address may differ from the address that executes transactions.
      </p>

      {!connected && (
        <p className="text-sm text-ink-3">
          Connect a wallet to see on-chain addresses.
        </p>
      )}

      {connected && !factoryConfigured && (
        <p className="text-sm text-ink-2">
          Account factory is not configured; publishing address cannot be derived.
        </p>
      )}

      {error && <p className="text-sm text-ink-2">{error}</p>}

      {loading && connected && factoryConfigured && (
        <p className="text-sm text-ink-3">Loading addresses…</p>
      )}

      {connected && (
        <div className="space-y-3">
          {accountsDiverged && adminAddress && executionAddress ? (
            <>
              <AddressRow label="Admin (personal)" address={adminAddress} />
              <AddressRow label="Execution account" address={executionAddress} />
            </>
          ) : (
            <AddressRow label="Personal wallet" address={adminAddress ?? executionAddress} />
          )}

          {factoryConfigured && smartAccountAddress && (
            <div>
              <AddressRow label="Publishing account" address={smartAccountAddress} />
              {smartAccountDeployed !== null && (
                <p className="mt-1 text-sm text-ink-3">
                  {smartAccountDeployed ? (
                    <span className="text-ink">Contract deployed</span>
                  ) : (
                    <span className="text-ink-2">
                      Not deployed yet. Your first publish deploys it.
                    </span>
                  )}
                </p>
              )}
            </div>
          )}

          {TwinFundAccounts ? (
            <Suspense fallback={null}>
              <TwinFundAccounts addresses={[adminAddress, executionAddress, smartAccountAddress]} />
            </Suspense>
          ) : null}

          {smartAccountAddress && (
            <div>
              <span className="text-sm text-ink-2">
                Account admin
              </span>
              <p className="mt-1 text-sm">
                {accountAdminStatusLoading ? (
                  <span className="text-ink-3">Checking the account’s admins…</span>
                ) : accountAdminStatusError ? (
                  <span className="text-ink-2">Unable to check the account’s admins right now.</span>
                ) : walletIsAccountAdmin === true ? (
                  <span className="text-ink">Your wallet administers this account</span>
                ) : walletIsAccountAdmin === false ? (
                  <span className="text-ink-2">
                    {smartAccountDeployed === false
                      ? 'Not deployed yet — your first publish deploys it with your wallet as admin.'
                      : 'Your wallet isn’t an admin of this account, so it can’t publish from it.'}
                  </span>
                ) : (
                  <span className="text-ink-3">Not checked yet</span>
                )}
              </p>
            </div>
          )}
        </div>
      )}

      {moduleContractAddress && (
        <div className="border-t border-rule pt-3">
          <button
            type="button"
            className="flex w-full items-center justify-between text-left text-sm font-medium text-ink hover:bg-wash"
            aria-expanded={advancedOpen}
            onClick={() => setAdvancedOpen((o) => !o)}
          >
            <span>Advanced</span>
            <ChevronDown
              className={cn(
                'h-5 w-5 shrink-0 text-ink-2 transition',
                advancedOpen && 'rotate-180',
              )}
              aria-hidden
            />
          </button>
          {advancedOpen && (
            <div className="pt-2">
              <AddressRow label="Module contract (network)" address={moduleContractAddress} />
              <p className="mt-2 text-sm text-ink-3">
                Shared network contract for modular execution — not your personal account.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
