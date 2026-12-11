import { BaseArweaveClient, summarizePublishWork, type IItem } from '@seedprotocol/sdk'
import {
  estimatePublishCost,
  getCachedTokenPrices,
  getPublishPublicClient,
  repricePublishCostEstimate,
  type MarketRates,
  type PublishCostEstimate,
  type PublishMode,
} from '@seedprotocol/publish'
import { appChainProfile } from '~/helpers/chain'
import { mergePublishWork } from '~/helpers/publishCost'

const TTL_MS = 60_000
const ARWEAVE_PRICE_REF_BYTES = 1_000_000

let cache: MarketRates | null = null
let inflight: Promise<MarketRates> | null = null

function gatewayBaseUrl(): string {
  if (typeof BaseArweaveClient.getBaseUrl === 'function') {
    return BaseArweaveClient.getBaseUrl()
  }
  return `${BaseArweaveClient.getProtocol()}://${BaseArweaveClient.getHost()}`
}

async function fetchWinstonPerByte(): Promise<number> {
  const url = `${gatewayBaseUrl()}/price/${ARWEAVE_PRICE_REF_BYTES}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Arweave price failed: ${res.status}`)
  const winston = BigInt((await res.text()).trim())
  const perByte = Number(winston) / ARWEAVE_PRICE_REF_BYTES
  if (!Number.isFinite(perByte) || perByte <= 0) {
    throw new Error('Invalid winston/byte')
  }
  return perByte
}

/** Market rates without `getArweave().transactions.getPrice` (that client hangs on :1984). */
export async function getHostMarketRates(): Promise<MarketRates> {
  // Callers show no cost when this throws: an unpriced chain's ETH costs nothing real (0131).
  if (!appChainProfile.priced) {
    throw new Error(`${appChainProfile.name} has no market price for ${appChainProfile.nativeCurrency.symbol}.`)
  }
  const now = Date.now()
  if (cache && now - cache.fetchedAt < TTL_MS) return cache
  if (inflight) return inflight

  inflight = (async () => {
    try {
      const [prices, gasPriceWei, winstonPerByte] = await Promise.all([
        getCachedTokenPrices(),
        getPublishPublicClient().getGasPrice(),
        fetchWinstonPerByte(),
      ])
      const next: MarketRates = {
        ...prices,
        gasPriceWei,
        winstonPerByte,
        fetchedAt: Date.now(),
      }
      cache = next
      return next
    } catch (err) {
      if (cache) return cache
      throw err
    } finally {
      inflight = null
    }
  })()

  return inflight
}

export async function estimateHostPublishCost(
  item: IItem<any>,
  options?: {
    publishMode?: PublishMode
    /** Items Publish runs first, as patches (a portfolio's edited published children, 0205). */
    publishedFirst?: readonly IItem<any>[]
  },
): Promise<PublishCostEstimate> {
  const rates = await getHostMarketRates()
  const first = options?.publishedFirst ?? []
  if (!first.length) return estimatePublishCost(item, { publishMode: options?.publishMode, rates })
  const [own, ...children] = await Promise.all([
    summarizePublishWork(item, { publishMode: options?.publishMode }),
    ...first.map((child) => summarizePublishWork(child, { publishMode: 'patch' })),
  ])
  return estimatePublishCost(item, { publishMode: options?.publishMode, rates, work: mergePublishWork(own!, children) })
}

/** The SDK's reprice, on the host's rates (its default reads them with `getPrice`, above). */
export async function repriceHostPublishCost(
  prev: PublishCostEstimate,
): Promise<PublishCostEstimate> {
  return repricePublishCostEstimate(prev, await getHostMarketRates())
}
