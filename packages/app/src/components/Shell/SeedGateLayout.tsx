import { useEffect, useMemo } from 'react'
import { Outlet } from 'react-router'
import { SeedClientGate, useGlobalServiceStatus } from '@seedprotocol/react'
import type { SeedConstructorOptions } from '@seedprotocol/sdk'
import LoadingScreen from '~/components/LoadingScreen'
import { useClientInitError, useIsClientReady } from '~/hooks/useIsClientReady'
import { buildClientInitGateway } from '~/helpers/seedGatewayConfig'
import { getSeedChainConfig } from '~/helpers/chain'
import { startFreshRestarted } from '~/helpers/startFresh'
import seedSchema from '../../../seedSchema.json'

const baseSeedInitConfig: SeedConstructorOptions = {
  config: {
    endpoints: {
      filePaths: '/app-files',
      files: '/app-files',
    },
    // EAS read chain and a per-chain `filesDir` (`.seed` on OP Sepolia).
    ...getSeedChainConfig(),
  },
  addresses: [],
  /** Hydrate from EAS when `setAddresses` persists; avoids duplicate `syncFromEas` in wallet sync. */
  syncFromEasOnAddressChange: true,
}

type SeedClientGateSchema = Parameters<typeof SeedClientGate>[0]['schema']

const schema = seedSchema as unknown as SeedClientGateSchema

/**
 * SeedClientGate keeps children mounted (CSS-hidden) during init. Route trees that call
 * BaseDb.getAppDb() during render (e.g. useItemPublishStatus) must not mount until IDLE.
 */
function SeedReadyOutlet() {
  const isClientReady = useIsClientReady()
  if (!isClientReady) return null
  return <Outlet />
}

export default function SeedGateLayout() {
  const initError = useClientInitError()
  const { status, stopReason } = useGlobalServiceStatus()
  const stoppedByReset = status === 'stopped' && stopReason === 'reset'
  useEffect(() => {
    if (status !== 'stopped') startFreshRestarted()
  }, [status])
  const seedInitConfig = useMemo((): SeedConstructorOptions => {
    const gatewayFallbacks = buildClientInitGateway()
    return {
      ...baseSeedInitConfig,
      config: {
        ...baseSeedInitConfig.config,
        ...gatewayFallbacks,
      },
    }
  }, [])

  // Without a class the gate sizes itself 100vw × 100vh: a classic scrollbar then scrolls the page
  // sideways, and long pages overflow the box instead of growing it.
  return (
    <SeedClientGate
      initConfig={seedInitConfig}
      schema={schema}
      loadingComponent={<LoadingScreen error={initError} stoppedByReset={stoppedByReset} />}
      wrapperClassName="relative flex min-h-dvh w-full"
    >
      <SeedReadyOutlet />
    </SeedClientGate>
  )
}
