import { describe, expect, test } from 'bun:test'
import { getPreferredArweaveReadBaseUrls } from '@seedprotocol/sdk'
import { configureArweaveReadGateway } from '~/helpers/arweaveReadGateway'

const HYPER = 'https://app.local.permapress.xyz:43844/api/seed-gateway'

describe('configureArweaveReadGateway', () => {
  test('hands the Hyper base to the SDK as its preferred /raw read gateway', () => {
    configureArweaveReadGateway(`${HYPER}/`)
    expect(getPreferredArweaveReadBaseUrls()).toEqual([HYPER])
  })

  test('clears the preferred list when there is no Hyper path', () => {
    configureArweaveReadGateway(HYPER)
    configureArweaveReadGateway(null)
    expect(getPreferredArweaveReadBaseUrls()).toEqual([])
  })
})
