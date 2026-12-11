import { useCallback, useEffect, useRef, useState } from 'react'
import {
  labelForHyperGatewayProbe,
  probeConfiguredArweaveGateway,
  type ArweaveGatewayStatusResult,
} from '~/helpers/arweaveGatewayStatus'

const POLL_INTERVAL_MS = 30_000

export type ArweaveGatewayUiStatus = 'checking' | 'reachable' | 'unreachable'

export type ArweaveGatewayStatusState = {
  status: ArweaveGatewayUiStatus
  arweaveBaseUrl: string | null
  detail: string
  /** Null when Hyper is not configured for this transport. */
  hyperDetail: string | null
  hyperBaseUrl: string | null
  refresh: () => void
}

function detailFromResult(result: ArweaveGatewayStatusResult): string {
  if (result.reachable) {
    return 'Connected via HTTP gateway'
  }
  if (result.error && result.error !== 'Aborted') {
    return `Unreachable — ${result.error}`
  }
  return 'Unreachable'
}

/**
 * Polls configured Arweave gateway reachability for the left-nav status indicator.
 */
export function useArweaveGatewayStatus(): ArweaveGatewayStatusState {
  /** The last finished probe; null until the first one finishes. */
  const [result, setResult] = useState<ArweaveGatewayStatusResult | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const runProbe = useCallback(async () => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    const next = await probeConfiguredArweaveGateway(controller.signal)
    if (controller.signal.aborted) return
    setResult(next)
  }, [])

  useEffect(() => {
    void runProbe()

    const intervalId = window.setInterval(() => {
      void runProbe()
    }, POLL_INTERVAL_MS)

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runProbe()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisibility)
      abortRef.current?.abort()
    }
  }, [runProbe])

  if (!result) {
    return {
      status: 'checking',
      arweaveBaseUrl: null,
      detail: 'Checking Arweave…',
      hyperDetail: null,
      hyperBaseUrl: null,
      refresh: runProbe,
    }
  }
  return {
    status: result.reachable ? 'reachable' : 'unreachable',
    arweaveBaseUrl: result.arweaveBaseUrl,
    detail: detailFromResult(result),
    hyperDetail: labelForHyperGatewayProbe(result.hyperReachable),
    hyperBaseUrl: result.hyperBaseUrl,
    refresh: runProbe,
  }
}
