import { HtmlEmbeddedDataUriLimitError, PublishUploadChangedError } from '@seedprotocol/sdk'
import {
  AttestationAttemptOpenError,
  AttestationOutcomeUnknownError,
  AttestationRecordError,
  isEip7702ModularAccountPublishError,
  isManagedAccountPublishError,
  isPublishGasError,
  isPublishServiceUnreachableError,
  PublishChainConfigError,
  UploadNeedsConfirmError,
  UploadTooLargeError,
  type Eip7702ModularAccountPublishErrorCode,
  type ManagedAccountPublishErrorCode,
  type PublishGasErrorCode,
  type PublishServiceUnreachableCode,
} from '@seedprotocol/publish'
import { appChainProfile } from '~/helpers/chain'
import { PERMAPRESS_ENV, type PermapressEnv } from '~/helpers/features'
import { uploadConfirmSentence, uploadTooLargeSentence } from '~/helpers/publishCost'

const chainName = appChainProfile.name

const FRIENDLY_HTML_EMBEDDED_LIMIT =
  'The body HTML has too many or too large inline images, or an unsupported embedded image type. Reduce count or size, use smaller images, or rely on the featured image field where possible.'

/** Lines for the error codes whose SDK message isn't written for the author; other codes keep it. */
const FRIENDLY_BY_CODE: Partial<
  Record<
    | ManagedAccountPublishErrorCode
    | Eip7702ModularAccountPublishErrorCode
    | UploadNeedsConfirmError['code']
    | UploadTooLargeError['code']
    | AttestationAttemptOpenError['code']
    | AttestationOutcomeUnknownError['code']
    | AttestationRecordError['code']
    | PublishUploadChangedError['code']
    | PublishGasErrorCode,
    string
  >
> = {
  MANAGED_ACCOUNT_UNAVAILABLE:
    'Could not reach the managed publishing account. Reconnect with the same sign-in method and try again.',
  AUTOMATION_ACCOUNT_FUNDED:
    'Your publishing account holds more than 0.001 ETH, and Auto-publish won’t add its key to an account holding that much. Move the ETH out, then turn it on again.',
  // The app sets the account up as part of Publish (`autoDeployManagedAccount`); there is no
  // setup screen to send the author to, so these say what Publish again does.
  MANAGED_ACCOUNT_NOT_DEPLOYED: `Publishing stopped before anything was sent to ${chainName}: your publishing account couldn’t be set up there. Publish again to set it up again. If it stops the same way, this is a problem on our side, not with your post.`,
  EXECUTOR_MODULE_NOT_INSTALLED: `Publishing stopped before anything was sent to ${chainName}: your publishing account couldn’t be readied to publish. If publishing again stops the same way, this is a problem on our side, not with your post.`,
  // The SDK writes these messages for developers (tx hash, decoded revert, a hardhat hint);
  // they stay in the technical detail.
  PUBLISH_PREFLIGHT_FAILED: `Publishing stopped before anything was sent to ${chainName}: the check beforehand found it would fail. This is a problem on our side, not with your post.`,
  MULTI_PUBLISH_NOT_ROUTED: `Publishing stopped before anything was sent to ${chainName}: this app and the publishing contract don’t match. This is a problem on our side, not with your post.`,
  // Seed splits a publish over the limit into several transactions (0.8.3); this is what's left.
  // `tooLargeLine` picks a more specific line from the message when Seed names one item or a cycle.
  PUBLISH_TOO_LARGE: `Publishing stopped before anything was sent to ${chainName}: this publish is too large for one transaction, and publishing it again will stop the same way.`,
  // The Publish confirm step normally catches these first; they show when its estimate failed.
  // A saved run has no estimate, so these name no sizes; a live error's lines come from its own
  // estimate, as the confirm step's do.
  UPLOAD_NEEDS_CONFIRM:
    'This publish is a large upload and needs your confirmation. Nothing was uploaded. Publish again and confirm the upload.',
  UPLOAD_TOO_LARGE: 'This publish uploads more than one publish can. Nothing was uploaded.',
  UPLOAD_CHANGED_DURING_PUBLISH:
    'The post changed while it was publishing, so the publish stopped before anything was attested. Publish again to publish the latest version.',
  // These name the seed's local id; the run's Retry is the way on from each.
  ATTESTATION_OUTCOME_UNKNOWN: `We can’t tell yet whether this publish reached ${chainName}. Retry checks again.`,
  ATTESTATION_ATTEMPT_OPEN: `An earlier publish of this post may still reach ${chainName}, so this one stopped before sending. Retry the earlier publish to check it.`,
  ATTESTATION_RECORD_FAILED: `This publish reached ${chainName}, but the app couldn’t save the result. Retry saves it without publishing again.`,
  // Seed 0.8.4 stops before sending when the node can't estimate gas, and parks the run with its
  // uploads; Retry estimates again.
  GAS_ESTIMATE_UNAVAILABLE: `Publishing stopped before anything was sent to ${chainName}: the network couldn’t estimate what it would cost. Retry tries again.`,
  USEROP_FAILED_NO_REASON: 'Publishing failed due to a network gas issue. Please try again.',
  USEROP_REVERTED: `Publishing failed on ${chainName} because of a bug on our side, not a problem with your post.`,
  EIP7702_MODULAR_ACCOUNT_UNAVAILABLE:
    'The in-app modular wallet is not available. Connect or unlock your modular wallet and try again.',
  EIP7702_MODULAR_NOT_UPGRADED: `Publishing stopped before anything was sent to ${chainName}: your modular account isn’t upgraded there yet. If publishing again stops the same way, this is a problem on our side, not with your post.`,
  EIP7702_MODULAR_DEPLOY_FAILED: `Deploying the modular account on ${chainName} failed. Check your connection and wallet, then try again.`,
  EIP7702_MODULAR_NOT_CONFIRMED:
    'The modular account deploy did not confirm on-chain in time. Wait a moment and try publishing again.',
}

/**
 * `PUBLISH_TOO_LARGE` when Seed couldn't split the publish: one item, or items that refer to each
 * other, too large for a transaction on their own (Seed's `unitTooLargeError`, 0.8.3). Its message
 * names them by local id, which the author can't read, so the line says which case it is.
 */
const TOO_LARGE_ITEM = `Publishing stopped before anything was sent to ${chainName}: one item in this publish is too large for a transaction on its own, so publishing again will stop the same way. Remove some of its text, then publish again.`
const TOO_LARGE_CYCLE = `Publishing stopped before anything was sent to ${chainName}: items in this publish that refer to each other are too large for one transaction together, so publishing again will stop the same way. Remove some of their text, then publish again.`

function tooLargeLine(message: string | undefined): string | undefined {
  if (!message) return undefined
  if (message.startsWith('The cycle of references between ')) return TOO_LARGE_CYCLE
  if (/^Item \S+ is too large for one transaction/.test(message)) return TOO_LARGE_ITEM
  return undefined
}

function friendlyForCode(code: string | undefined, message?: string): string | undefined {
  if (!code) return undefined
  if (code === 'PUBLISH_TOO_LARGE') return tooLargeLine(message) ?? FRIENDLY_BY_CODE.PUBLISH_TOO_LARGE
  return FRIENDLY_BY_CODE[code as keyof typeof FRIENDLY_BY_CODE]
}

function isHtmlEmbeddedLimitMessageString(s: string): boolean {
  return (
    s.includes('Too many distinct embedded images') ||
    s.includes('Total embedded image size exceeds') ||
    s.includes('Embedded image exceeds max size') ||
    s.includes('Invalid base64 in embedded image data URI') ||
    s.includes('Unsupported embedded image type:')
  )
}

function isHtmlEmbeddedLimit(error: unknown): boolean {
  if (error instanceof HtmlEmbeddedDataUriLimitError) return true
  if (typeof error === 'string') return isHtmlEmbeddedLimitMessageString(error)
  return (error as { name?: unknown } | null)?.name === 'HtmlEmbeddedDataUriLimitError'
}

function isPublishChainConfigError(error: unknown): error is PublishChainConfigError {
  if (error instanceof PublishChainConfigError) return true
  return (
    error != null &&
    typeof error === 'object' &&
    (error as { name?: string }).name === 'PublishChainConfigError' &&
    Array.isArray((error as { problems?: unknown }).problems)
  )
}

function isCodedPublishStateError(
  error: unknown,
): error is
  | AttestationAttemptOpenError
  | AttestationOutcomeUnknownError
  | AttestationRecordError
  | PublishUploadChangedError {
  return (
    error instanceof AttestationAttemptOpenError ||
    error instanceof AttestationOutcomeUnknownError ||
    error instanceof AttestationRecordError ||
    error instanceof PublishUploadChangedError
  )
}

/** A request that got no response, coded by Seed (0.8.4) or read from the step of an uncoded one. */
type ServiceFailure = {
  code: PublishServiceUnreachableCode
  /** Seed's URL for the service, credentials removed. */
  url?: string
  /** False when the failure came before the UserOp was sent; undefined when Seed can't tell. */
  userOpSent?: boolean
}

/**
 * The browser's own text when a request never got a response (the service is down, unreachable or
 * refused CORS): Chrome, Safari, Firefox. Seed 0.8.4 codes most of these as
 * `PublishServiceUnreachableError`, but on the thirdweb path it rethrows the original `TypeError`
 * when the bundler and RPC both answer its check afterwards, so the message is all there is.
 */
const NETWORK_FAILURE_MESSAGES = new Set([
  'Failed to fetch',
  'Load failed',
  'NetworkError when attempting to fetch resource.',
])

function isNetworkFailure(error: unknown): boolean {
  const message = typeof error === 'string' ? error : error instanceof Error ? error.message : undefined
  return message != null && NETWORK_FAILURE_MESSAGES.has(message.trim())
}

/** Where the run was when it failed: the publish machine's state, Seed's `errorStep`. */
export type PublishFailureOptions = {
  step?: string | null
  /** For tests; defaults to this build's environment. */
  env?: PermapressEnv
}

const ATTESTING_STEPS = new Set(['creatingAttestations', 'creatingAttestationsDirectToEas'])
// Uploads go through the Arweave upload service; "bundler" in these names is the upload bundler.
const UPLOADING_STEPS = new Set(['uploadingViaBundler', 'uploadingViaBundlerPhase2'])

const bundlerName = appChainProfile.bundlerUrl ?? 'thirdweb’s bundler'

/** An uncoded network failure's service, from the step it failed at. */
function serviceAtStep(step: string | null | undefined): ServiceFailure | undefined {
  if (step != null && ATTESTING_STEPS.has(step)) return { code: 'BUNDLER_UNREACHABLE' }
  if (step != null && UPLOADING_STEPS.has(step)) return { code: 'UPLOAD_SERVICE_UNREACHABLE' }
  return undefined
}

const SERVICE_CODES = new Set<string>(['BUNDLER_UNREACHABLE', 'RPC_UNREACHABLE', 'UPLOAD_SERVICE_UNREACHABLE'])

/** A saved run's coded service failure: the code, and `errorService`'s JSON `{ url, userOpSent? }`. */
function serviceOfRecord(record: PublishFailureRecord): ServiceFailure | undefined {
  if (record.errorCode == null || !SERVICE_CODES.has(record.errorCode)) return undefined
  const failure: ServiceFailure = { code: record.errorCode as PublishServiceUnreachableCode }
  try {
    const saved = JSON.parse(record.errorService ?? 'null') as { url?: unknown; userOpSent?: unknown } | null
    if (typeof saved?.url === 'string') failure.url = saved.url
    if (typeof saved?.userOpSent === 'boolean') failure.userOpSent = saved.userOpSent
  } catch {
    // An unreadable errorService still has its code.
  }
  return failure
}

/**
 * An attempt is saved before the send. Seed closes it when the UserOp wasn't sent
 * (`userOpSent: false`), so Retry sends again; otherwise the line can't say whether anything
 * reached the chain, and Retry checks the attempt on chain before sending again.
 */
function serviceFailureLine(failure: ServiceFailure, env: PermapressEnv): string {
  const twinHint =
    env === 'development' ? ' In development, check that the local twin (bun run twin:up) is running.' : ''
  if (failure.code === 'UPLOAD_SERVICE_UNREACHABLE') {
    return `Couldn’t reach the Arweave upload service, so the upload stopped before anything was attested. Check your connection and publish again.${twinHint}`
  }
  const service =
    failure.code === 'BUNDLER_UNREACHABLE'
      ? `the service that sends publishes to ${chainName}`
      : `the ${chainName} network`
  if (failure.userOpSent === false) {
    return `Couldn’t reach ${service}, so this publish wasn’t sent. Retry sends it again.${twinHint}`
  }
  return `Couldn’t reach ${service}, so we can’t tell yet whether this publish was sent. Retry checks before sending again.${twinHint}`
}

function serviceFailureDetail(message: string, failure: ServiceFailure): string {
  if (failure.url) return `${message} (${failure.url})`
  if (failure.code === 'BUNDLER_UNREACHABLE') return `${message} (bundler: ${bundlerName})`
  if (failure.code === 'UPLOAD_SERVICE_UNREACHABLE') return `${message} (Arweave upload service)`
  return message
}

function serviceOfError(error: unknown, step: string | null | undefined): ServiceFailure | undefined {
  if (isPublishServiceUnreachableError(error)) {
    return { code: error.code, url: error.url, userOpSent: error.userOpSent }
  }
  return isNetworkFailure(error) ? serviceAtStep(step) : undefined
}

/**
 * What our gateway means by refusing an upload (0354). Seed keeps only the status, in this message,
 * and gives the error no code.
 */
const REFUSED_UPLOADS: Record<string, string> = {
  'Batch upload failed: 401': 'This publish was started too long ago to finish. Publish again.',
  'Batch upload failed: 402': 'This publish is larger than what is left of your publishing allowance.',
  'Batch upload failed: 429': 'There have been too many uploads for now. Try again in an hour.',
}
// Seed's words around what `authorizePublish` threw, which is written for the author.
const NOT_AUTHORIZED = /^@seedprotocol\/publish: publish of \S+ was not authorized: (.+)$/s

/**
 * The line for a publish the allowance stopped, before or during its upload. Reads the error's cause
 * too: Seed's `waitForPublishActor` wraps the run's own error.
 */
export function allowanceLine(error: unknown): string | undefined {
  const message = messageOf(error)
  const line = REFUSED_UPLOADS[message] ?? NOT_AUTHORIZED.exec(message)?.[1]
  if (line) return line
  const cause = error instanceof Error ? (error as { cause?: unknown }).cause : undefined
  return cause == null ? undefined : allowanceLine(cause)
}

function messageOf(error: unknown): string {
  return typeof error === 'string' ? error : error instanceof Error ? error.message : String(error)
}

/** User-facing publish failure line (the run inspector, Runs, Activity). */
export function formatPublishFailureMessage(error: unknown, options: PublishFailureOptions = {}): string {
  const service = serviceOfError(error, options.step)
  if (service) return serviceFailureLine(service, options.env ?? PERMAPRESS_ENV)
  const allowance = allowanceLine(error)
  if (allowance) return allowance
  if (isHtmlEmbeddedLimit(error)) {
    return FRIENDLY_HTML_EMBEDDED_LIMIT
  }
  if (error instanceof UploadTooLargeError) {
    return `${uploadTooLargeSentence(error.estimate)} Nothing was uploaded.`
  }
  if (error instanceof UploadNeedsConfirmError) {
    return `${uploadConfirmSentence(error.estimate)} Nothing was uploaded. Publish again and confirm the upload.`
  }
  if (
    isEip7702ModularAccountPublishError(error) ||
    isManagedAccountPublishError(error) ||
    isPublishGasError(error) ||
    isCodedPublishStateError(error)
  ) {
    return friendlyForCode(error.code, error.message) ?? error.message
  }
  if (isPublishChainConfigError(error)) {
    return `This app isn’t set up to publish on ${chainName}: ${error.problems.join(' ')}`
  }
  if (error instanceof Error) return error.message
  if (error == null) return ''
  return String(error)
}

/** A failure line without its sentences about Retry, for a page that doesn't offer Retry. */
export function withoutRetrySentences(line: string): string {
  return line.replace(/(?<=[.!?]) Retry [^.]*\.(?= |$)/g, '')
}

/** Original SDK text for expandable details when the summary is friendly-wrapped. */
export function publishFailureTechnicalDetail(
  error: unknown,
  options: PublishFailureOptions = {},
): string | undefined {
  const service = serviceOfError(error, options.step)
  if (service) return serviceFailureDetail(messageOf(error), service)
  if (isHtmlEmbeddedLimit(error)) {
    if (typeof error === 'string') return error
    return error instanceof Error ? error.message : undefined
  }
  if (messageOf(error) in REFUSED_UPLOADS) return messageOf(error)
  if (
    isEip7702ModularAccountPublishError(error) ||
    isManagedAccountPublishError(error) ||
    error instanceof UploadNeedsConfirmError ||
    error instanceof UploadTooLargeError ||
    isPublishGasError(error) ||
    isCodedPublishStateError(error)
  ) {
    return error.message
  }
  return undefined
}

/**
 * A saved run's failure. Seed keeps only the error's message and code (and for a service that gave
 * no response, `errorService`), so the code picks the line, and the step tells an uncoded network
 * failure's service.
 */
type PublishFailureRecord = {
  errorMessage?: string
  errorCode?: string
  errorDetails?: string
  errorStep?: string | null
  errorService?: string | null
}

export function formatPublishRecordFailure(
  record: PublishFailureRecord,
  options: Pick<PublishFailureOptions, 'env'> = {},
): string {
  const service = serviceOfRecord(record)
  if (service) return serviceFailureLine(service, options.env ?? PERMAPRESS_ENV)
  return (
    friendlyForCode(record.errorCode, record.errorMessage) ??
    formatPublishFailureMessage(record.errorMessage, { ...options, step: record.errorStep })
  )
}

export function publishRecordTechnicalDetail(record: PublishFailureRecord): string | undefined {
  if (record.errorDetails != null && record.errorDetails.trim() !== '') {
    // A network failure's saved stack doesn't say which service; errorService or the step does.
    const service =
      serviceOfRecord(record) ?? (isNetworkFailure(record.errorMessage) ? serviceAtStep(record.errorStep) : undefined)
    return service
      ? `${serviceFailureDetail(record.errorMessage ?? '', service)}\n\n${record.errorDetails}`
      : record.errorDetails
  }
  const service = serviceOfRecord(record)
  if (service) return serviceFailureDetail(record.errorMessage ?? '', service)
  if (friendlyForCode(record.errorCode)) return record.errorMessage
  return publishFailureTechnicalDetail(record.errorMessage, { step: record.errorStep })
}
