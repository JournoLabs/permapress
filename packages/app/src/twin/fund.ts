import { appChainProfile } from '~/helpers/chain'

/** ETH per account, matching `bun run twin:fund`'s habit of generous balances. */
export const TWIN_FUND_ETH = 10n

/**
 * Same call as seed-protocol's `bun run twin:fund`: `hardhat_setBalance` on the twin's node.
 * Every `twin:up` resets the chain to the fork block, so balances need setting again after one.
 */
export async function fundOnTwin(addresses: string[], eth: bigint = TWIN_FUND_ETH): Promise<void> {
  const rpc = appChainProfile.rpcUrl
  if (!rpc) throw new Error('No twin RPC: start the app with CHAIN=twin.')
  const wei = `0x${(eth * 10n ** 18n).toString(16)}`
  for (const address of addresses) {
    const res = await fetch(rpc, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'hardhat_setBalance', params: [address, wei] }),
    })
    const body = (await res.json()) as { error?: { message?: string } }
    if (!res.ok || body.error) {
      throw new Error(body.error?.message ?? `hardhat_setBalance failed: ${res.status}`)
    }
  }
}

export function twinFundCommand(addresses: string[], eth: bigint = TWIN_FUND_ETH): string {
  return `bun run twin:fund ${addresses.join(' ')} --eth ${eth}`
}
