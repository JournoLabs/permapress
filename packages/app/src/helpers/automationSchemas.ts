import {
  ensureEasSchemasForModels,
  getPublishWallet,
  type EnsureEasSchemasResult,
} from '@seedprotocol/publish'
import seedSchema from '../../seedSchema.json'

/**
 * What Auto-publish attests: a Post, and a stand-in for a name nobody assigned (0251). Seed follows
 * a Post's refs to Identity, Image and Html, so `Identity` adds nothing to the check today; it is
 * named because the key publishes one by itself.
 */
export const AUTOMATION_MODELS = ['Post', 'Identity']
/** Model names are scoped to a schema; without it, a second loaded schema with a Post throws. */
export const AUTOMATION_SCHEMA_NAME = seedSchema.metadata.name

type EnsureForModels = typeof ensureEasSchemasForModels
type Account = Parameters<EnsureForModels>[1]

/**
 * Registers the EAS schemas an automated Post publish can attest, with the owner's wallet.
 * Any wallet that isn't a session key may register one (Seed 0.8.2); the owner's is the one Turn on
 * has. The automation session key can't, so a run that meets a missing one fails
 * (EAS_SCHEMAS_NOT_REGISTERED) until a wallet does this. Turn on calls it every time, because a
 * seedSchema.json version can add a property after the grant exists. Where the only registration of
 * a definition has a resolver, Seed registers its own with the zero resolver.
 *
 * A dry run first, so a chain that has them all costs reads only and shows no note. Each missing
 * schema is two owner transactions (register, then name).
 */
export async function ensureAutomationSchemas(input: {
  account?: Account | null
  onRegistering?: (missing: string[]) => void
  ensure?: EnsureForModels
}): Promise<EnsureEasSchemasResult> {
  const ensure = input.ensure ?? ensureEasSchemasForModels
  const account = input.account ?? getPublishWallet()
  if (!account) {
    throw new Error('Connect your wallet to turn on Auto-publish.')
  }
  const options = { schemaName: AUTOMATION_SCHEMA_NAME }
  const { missing } = await ensure(AUTOMATION_MODELS, account, { ...options, dryRun: true })
  if (missing.length === 0) return { missing, registered: [] }
  input.onRegistering?.(missing)
  return ensure(AUTOMATION_MODELS, account, options)
}
