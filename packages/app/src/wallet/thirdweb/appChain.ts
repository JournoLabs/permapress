import { defineChain, type Chain } from 'thirdweb'
import { optimismSepolia } from 'thirdweb/chains'
import type { ChainProfile } from '@permapress/imprint'
import { appChainProfile } from '~/helpers/chain'

export function toThirdwebChain(profile: ChainProfile): Chain {
  // Unchanged default: thirdweb's own definition, its edge RPC, its explorer list.
  if (profile.id === optimismSepolia.id && !profile.rpcUrl) return optimismSepolia
  return defineChain({
    id: profile.id,
    name: profile.name,
    nativeCurrency: profile.nativeCurrency,
    testnet: profile.testnet || undefined,
    ...(profile.rpcUrl ? { rpc: profile.rpcUrl } : {}),
  })
}

const appChain = toThirdwebChain(appChainProfile)

/** thirdweb chain for wallets, smart accounts and the connect button. */
export function getAppChain(): Chain {
  return appChain
}
