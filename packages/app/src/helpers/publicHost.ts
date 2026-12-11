import { DEFAULT_PUBLIC_HOST } from '@permapress/imprint'
import { appChainProfile } from '~/helpers/chain'
import { readRuntimeEnv } from '~/platform/runtimeEnv'

const DEFAULT_PUBLIC_ORIGIN = `https://${DEFAULT_PUBLIC_HOST}`

/**
 * Origin of the host that renders published posts, or null when this environment has none
 * (0182). Read with `readRuntimeEnv('PUBLIC_HOST')`. `none` turns it off.
 * Unset: the production host — except on a local chain, whose records no public host can read.
 */
export function resolvePublicHostOrigin(
  raw: string | undefined,
  localChain: boolean,
): string | null {
  if (raw === undefined) return localChain ? null : DEFAULT_PUBLIC_ORIGIN
  if (raw.toLowerCase() === 'none') return null
  return raw.replace(/\/$/, '')
}

export const publicHostOrigin: string | null = resolvePublicHostOrigin(
  readRuntimeEnv('PUBLIC_HOST'),
  appChainProfile.preset === 'twin' || appChainProfile.local,
)
