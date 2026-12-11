import {
  getPublishConfig,
  isEip7702ModularAccountPublishError,
  isManagedAccountPublishError,
} from '@seedprotocol/publish'

/** Console prefix — filter DevTools with `permapress:publish`. */
const PUBLISH_DEBUG_PREFIX = '[permapress:publish]'

type PublishDebugPhase =
  | 'start'
  | 'skip'
  | 'no_address'
  | 'options_error'
  | 'before_publish_error'
  | 'result'
  | 'outcome'
  | 'publish_first'
  | 'exception'

function serializeUnknown(value: unknown, maxLen = 1200): string | null {
  if (value == null) return null
  if (value instanceof Error) {
    const causeValue = (value as Error & { cause?: unknown }).cause
    const cause =
      causeValue instanceof Error
        ? ` | cause: ${causeValue.message}`
        : causeValue != null
          ? ` | cause: ${String(causeValue)}`
          : ''
    return (value.message + cause).slice(0, maxLen)
  }
  if (typeof value === 'string') return value.slice(0, maxLen)
  try {
    return JSON.stringify(value).slice(0, maxLen)
  } catch {
    return String(value).slice(0, maxLen)
  }
}

export function formatPublishErrorForLog(error: unknown): Record<string, unknown> | null {
  if (error == null) return null
  if (isManagedAccountPublishError(error)) {
    return {
      type: 'ManagedAccountPublishError',
      code: error.code,
      message: error.message,
      managedAddress: error.managedAddress ?? null,
      underlying: serializeUnknown(error.underlyingCause),
    }
  }
  if (isEip7702ModularAccountPublishError(error)) {
    return {
      type: 'Eip7702ModularAccountPublishError',
      code: error.code,
      message: error.message,
      modularAddress: error.modularAddress ?? null,
      underlying: serializeUnknown(error.underlyingCause),
    }
  }
  return {
    type: error instanceof Error ? error.name : typeof error,
    message: serializeUnknown(error),
  }
}

/** Chain and factory Seed resolved for publishing; empty before `initPublish`. */
function publishChainSnapshot(): Record<string, unknown> {
  try {
    const cfg = getPublishConfig()
    return { chainId: cfg.chain.id, accountFactory: cfg.thirdwebAccountFactoryAddress ?? null }
  } catch {
    return {}
  }
}

/** Build-time / runtime flags safe to log in production (no secret values). */
export function getPublishEnvironmentSnapshot(): Record<string, unknown> {
  return {
    origin: typeof window !== 'undefined' ? window.location.origin : null,
    hostname: typeof window !== 'undefined' ? window.location.hostname : null,
    mode: import.meta.env.MODE,
    prod: import.meta.env.PROD,
    hasThirdwebClientId: Boolean(
      (import.meta.env.VITE_THIRDWEB_CLIENT_ID as string | undefined)?.trim(),
    ),
    hasUploadApiBaseUrl: Boolean(
      (import.meta.env.VITE_UPLOAD_API_BASE_URL as string | undefined)?.trim(),
    ),
    hasModularModuleContract: Boolean(
      (import.meta.env.VITE_MODULAR_ACCOUNT_MODULE_CONTRACT as string | undefined)?.trim(),
    ),
    ...publishChainSnapshot(),
  }
}

/** Structured publish diagnostics for production debugging, written to the console. */
export function logPublishDebug(
  phase: PublishDebugPhase,
  data: Record<string, unknown>,
  level: 'info' | 'warn' | 'error' = 'info',
): void {
  if (typeof console === 'undefined') return

  const payload = {
    phase,
    at: new Date().toISOString(),
    ...data,
  }

  const line = `${PUBLISH_DEBUG_PREFIX} ${phase}`
  if (level === 'error') {
    console.error(line, payload)
  } else if (level === 'warn') {
    console.warn(line, payload)
  } else {
    console.info(line, payload)
  }
}
