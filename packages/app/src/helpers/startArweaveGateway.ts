import type { PublishConfig } from '@seedprotocol/publish'
import { BaseArweaveClient } from '@seedprotocol/sdk'
import { configureArweaveReadGateway } from '~/helpers/arweaveReadGateway'
import { resolvePermapressSeedGatewayEndpoints } from '~/helpers/resolvePermapressSeedGatewayEndpoints'
import {
  getArweaveHostFromRuntime,
  getUploadApiBaseUrlFromRuntime,
} from '~/helpers/seedGatewayConfig'

export type PublishEndpoints = Pick<PublishConfig, 'uploadApiBaseUrl' | 'arweaveGraphqlUrl' | 'gatewayTransport'>

/**
 * Points reads at the resolved gateway and returns where publishing uploads. If the resolve
 * throws, reads use the plain HTTP gateway with no Hyper path, and uploads still go to our
 * gateway: with no seedprotocol.io fallback, a down gateway fails publish.
 */
export async function startArweaveGateway(): Promise<PublishEndpoints> {
  try {
    const { readPrimary, publish, hyperReadBaseUrl } = await resolvePermapressSeedGatewayEndpoints()
    configureArweaveReadGateway(hyperReadBaseUrl)
    // Scheme-aware lock so Hyper sidecar uses http://127.0.0.1:1984 (not https).
    BaseArweaveClient.setHost(`${readPrimary.arweaveProtocol}://${readPrimary.arweaveHost}`)
    return {
      uploadApiBaseUrl: publish.uploadApiBaseUrl,
      arweaveGraphqlUrl: readPrimary.arweaveGraphqlUrl,
      gatewayTransport: publish.mode,
    }
  } catch (err) {
    console.error('[bootstrap] gateway resolve failed; using the HTTP gateway', err)
    const base = `https://${getArweaveHostFromRuntime().replace(/^https?:\/\//, '')}`
    BaseArweaveClient.setHost(base)
    return {
      uploadApiBaseUrl: getUploadApiBaseUrlFromRuntime(),
      arweaveGraphqlUrl: `${base}/graphql`,
      gatewayTransport: 'http-gateway',
    }
  }
}
