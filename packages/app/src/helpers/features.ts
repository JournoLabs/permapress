import features from '../../../../features.json'
import { useApiCapabilities } from '~/helpers/apiCapabilities'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { useTesterFeatures } from '~/helpers/testerFeatures'

/**
 * Features that ship dark (0291). `features.json` at the repo root names each one and the
 * environments it is on in; it is off everywhere else. Flags are fixed at build time. A flag's
 * `testers` names environments where it is on only for the wallets the API lists (0305).
 */

export const PERMAPRESS_ENVS = ['development', 'preview', 'staging', 'production'] as const
export type PermapressEnv = (typeof PERMAPRESS_ENVS)[number]

export type Flag = {
  on: readonly string[]
  testers?: readonly string[]
  api?: readonly string[]
  decision?: string
}
export type FeatureName = keyof typeof features
const FLAGS: Record<FeatureName, Flag> = features

type BuildEnv = { VITE_PERMAPRESS_ENV?: string; VITE_VERCEL_ENV?: string; DEV?: boolean }

/**
 * Where this build runs. `VITE_PERMAPRESS_ENV` is set by `ci/deploy-staging` and `scripts/promote`;
 * otherwise the dev server is `development` and a Vercel branch build is `preview`. Anything else,
 * desktop included, is `production`, so a build that can't tell shows no dark features.
 */
export function resolvePermapressEnv(env: BuildEnv): PermapressEnv {
  const named = env.VITE_PERMAPRESS_ENV?.trim()
  if (named) {
    return (PERMAPRESS_ENVS as readonly string[]).includes(named)
      ? (named as PermapressEnv)
      : 'production'
  }
  if (env.DEV) return 'development'
  if (env.VITE_VERCEL_ENV === 'preview') return 'preview'
  return 'production'
}

export const PERMAPRESS_ENV = resolvePermapressEnv((import.meta.env ?? {}) as BuildEnv)

/** Whether a flag is on in `env`, by `on` alone. */
export function flagOn(flag: Flag, env: PermapressEnv): boolean {
  return flag.on.includes(env)
}

/** Whether a flag is on in `env` only for testers: the API's `/api/auth/features` lists them (0305). */
export function testersOn(flag: Flag, env: PermapressEnv): boolean {
  return flag.testers?.includes(env) ?? false
}

/**
 * Whether a flag that is on may show, given the API's capabilities (0171): every name in `api` is
 * listed. `null` capabilities (not read yet) hide a flag that needs any.
 */
export function capabilitiesMet(flag: Flag, capabilities: ReadonlySet<string> | null): boolean {
  const needs = flag.api ?? []
  if (needs.length === 0) return true
  return capabilities != null && needs.every((c) => capabilities.has(c))
}

/**
 * Whether a feature is on in this build, by its flag alone. One that lists `api` needs `useFeature`.
 * Off where `env` is only in `testers`: code outside React has no wallet to check.
 */
export function featureOn(name: FeatureName, env: PermapressEnv = PERMAPRESS_ENV): boolean {
  return flagOn(FLAGS[name], env)
}

/**
 * Whether a feature shows: its flag is on in `env`, or `env` is in its `testers` and the API's
 * tester list names it (0305); and every capability it lists in `api` is listed (0171).
 */
export function featureVisible(
  name: string,
  flag: Flag,
  env: PermapressEnv,
  capabilities: ReadonlySet<string> | null,
  testers: ReadonlySet<string> | null,
): boolean {
  const on = flagOn(flag, env) || (testersOn(flag, env) && testers?.has(name) === true)
  return on && capabilitiesMet(flag, capabilities)
}

/**
 * Whether a feature that may yet show is waiting on an answer: the API's capabilities, or, signed
 * in where it is tester-only, the tester list. Signed out, a tester-only feature is off, not pending.
 */
export function featurePending(
  flag: Flag,
  env: PermapressEnv,
  capabilities: ReadonlySet<string> | null,
  testers: ReadonlySet<string> | null,
  signedIn: boolean,
): boolean {
  const waitsOnApi = (flag.api ?? []).length > 0 && capabilities === null
  if (flagOn(flag, env)) return waitsOnApi
  if (testersOn(flag, env) && signedIn) return waitsOnApi || testers === null
  return false
}

/** Whether a feature shows, and whether that may still change once the API answers. */
export function useFeatureState(name: FeatureName): { on: boolean; pending: boolean } {
  const flag: Flag = FLAGS[name]
  const forTesters = testersOn(flag, PERMAPRESS_ENV)
  const { token } = useBillingSession()
  const testers = useTesterFeatures(forTesters)
  const mayShow = flagOn(flag, PERMAPRESS_ENV) || (forTesters && token != null)
  const capabilities = useApiCapabilities(mayShow && (flag.api ?? []).length > 0)
  return {
    on: featureVisible(name, flag, PERMAPRESS_ENV, capabilities, testers),
    pending: featurePending(flag, PERMAPRESS_ENV, capabilities, testers, token != null),
  }
}

/**
 * Whether a feature is on: its flag, or for a signed-in tester where it is tester-only (0305), and
 * every capability it lists in `api` is in the API's `/api/version` (0171). False until the API has
 * answered.
 */
export function useFeature(name: FeatureName): boolean {
  return useFeatureState(name).on
}

/** What's wrong with a `features.json`, for `scripts/test-features.ts`. Empty when nothing is. */
export function featureFileProblems(file: unknown): string[] {
  if (file == null || typeof file !== 'object' || Array.isArray(file)) return ['not an object']
  const problems: string[] = []
  for (const [name, flag] of Object.entries(file as Record<string, unknown>)) {
    if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name)) problems.push(`${name}: name isn't kebab-case`)
    if (flag == null || typeof flag !== 'object' || Array.isArray(flag)) {
      problems.push(`${name}: not an object`)
      continue
    }
    const { on, testers, api, decision, ...rest } = flag as Record<string, unknown>
    const known = (env: unknown) => {
      if (!(PERMAPRESS_ENVS as readonly unknown[]).includes(env)) {
        problems.push(`${name}: unknown environment ${JSON.stringify(env)}`)
      }
    }
    if (!Array.isArray(on) || on.length === 0) problems.push(`${name}: \`on\` must list environments`)
    else on.forEach(known)
    if (testers !== undefined) {
      if (!Array.isArray(testers)) problems.push(`${name}: \`testers\` must list environments`)
      else {
        testers.forEach(known)
        const onList: unknown[] = Array.isArray(on) ? on : []
        for (const env of testers) {
          if (onList.includes(env)) problems.push(`${name}: ${env} is in both \`on\` and \`testers\``)
        }
        // The API has no preview environment, so it can't name testers there (0305).
        if (testers.includes('preview') && !onList.includes('preview')) {
          problems.push(`${name}: \`testers\` can hold preview only if \`on\` does`)
        }
      }
    }
    if (api !== undefined && (!Array.isArray(api) || api.some((c) => typeof c !== 'string'))) {
      problems.push(`${name}: \`api\` must be a list of capability names`)
    }
    if (decision !== undefined && (typeof decision !== 'string' || !/^\d{4}$/.test(decision))) {
      problems.push(`${name}: \`decision\` must be a record number like "0291"`)
    }
    for (const key of Object.keys(rest)) problems.push(`${name}: unknown key ${key}`)
  }
  return problems
}

/** Flags on in every environment: each should be removed with its checks (0291). */
export function flagsOnEverywhere(file: Record<string, Flag>): string[] {
  return Object.entries(file)
    .filter(([, flag]) => PERMAPRESS_ENVS.every((env) => flag.on.includes(env)))
    .map(([name]) => name)
}
