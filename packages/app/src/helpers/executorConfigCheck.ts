import { getPublishConfig, readFactorySeedExecutor } from '@seedprotocol/publish'
import { appChainProfile } from '~/helpers/chain'

/**
 * Dev builds only: says at load when `VITE_MODULAR_ACCOUNT_MODULE_CONTRACT` isn't the executor the
 * factory installs. Seed only finds out on the first publish or Turn on, as an
 * `EXECUTOR_MODULE_NOT_INSTALLED` error. Never throws: a failed read just skips the check.
 */
export async function warnOnExecutorConfigMismatch(): Promise<void> {
  const { modularAccountModuleContract, thirdwebAccountFactoryAddress } = getPublishConfig()
  if (!thirdwebAccountFactoryAddress) return
  let executor: string | undefined
  try {
    executor = (await readFactorySeedExecutor(thirdwebAccountFactoryAddress as `0x${string}`))?.executor
  } catch (err) {
    console.warn('[executor-config] Could not read the factory’s Seed executor; skipped the check.', err)
    return
  }
  if (!executor) return
  const configured = modularAccountModuleContract?.trim()
  if (configured?.toLowerCase() === executor.toLowerCase()) return
  console.error(
    `[executor-config] VITE_MODULAR_ACCOUNT_MODULE_CONTRACT is ${configured || '(unset)'}, but the ` +
      `account factory ${thirdwebAccountFactoryAddress} on chain ${appChainProfile.id} installs the Seed ` +
      `executor ${executor}. Publishing and Auto-publish fail until they match: set it in .env (and ` +
      `MODULAR_ACCOUNT_MODULE_CONTRACT in permapress-api), then restart the dev server.`,
  )
}
