import { describe, expect, test } from 'bun:test'
import {
  ManagedAccountPublishError,
  PublishGasError,
  PublishNotAuthorizedError,
  PublishServiceUnreachableError,
  UploadTooLargeError,
} from '@seedprotocol/publish'
import { PublishUploadChangedError } from '@seedprotocol/sdk'
import { formatUploadBytes } from '~/helpers/publishCost'
import {
  formatPublishFailureMessage,
  formatPublishRecordFailure,
  publishFailureTechnicalDetail,
  publishRecordTechnicalDetail,
  withoutRetrySentences,
} from './formatPublishFailureMessage'

const developerText = 'UserOp reverted: tx 0xabc, revert Executor__NotAllowed()'

describe('saved publish failures', () => {
  test('a saved code gets the author line, and the SDK text moves to details', () => {
    const record = { errorMessage: developerText, errorCode: 'USEROP_REVERTED' }
    expect(formatPublishRecordFailure(record)).toMatch(/bug on our side/)
    expect(publishRecordTechnicalDetail(record)).toBe(developerText)
  })

  test('the line matches the one shown for the live error', () => {
    const error = new ManagedAccountPublishError(developerText, 'PUBLISH_PREFLIGHT_FAILED')
    expect(formatPublishRecordFailure({ errorMessage: developerText, errorCode: 'PUBLISH_PREFLIGHT_FAILED' })).toBe(
      formatPublishFailureMessage(error),
    )
    expect(publishFailureTechnicalDetail(error)).toBe(developerText)
  })

  test('the enrol refusals get author lines, without addresses', () => {
    expect(formatPublishRecordFailure({ errorMessage: developerText, errorCode: 'MANAGED_ACCOUNT_UNAVAILABLE' })).toMatch(
      /same sign-in method/,
    )
    expect(formatPublishRecordFailure({ errorMessage: developerText, errorCode: 'AUTOMATION_ACCOUNT_FUNDED' })).toMatch(
      /Move the ETH out/,
    )
  })

  test('account setup failures name no screen the app lacks', () => {
    for (const errorCode of ['MANAGED_ACCOUNT_NOT_DEPLOYED', 'EXECUTOR_MODULE_NOT_INSTALLED', 'EIP7702_MODULAR_NOT_UPGRADED']) {
      const line = formatPublishRecordFailure({ errorMessage: developerText, errorCode })
      expect(line).toMatch(/problem on our side/)
      expect(line).not.toMatch(/setup,|settings/)
    }
  })

  test('the upload limits get author lines, saved or live', () => {
    expect(formatPublishRecordFailure({ errorMessage: developerText, errorCode: 'UPLOAD_NEEDS_CONFIRM' })).toMatch(
      /confirm the upload/,
    )
    const saved = formatPublishRecordFailure({ errorMessage: developerText, errorCode: 'UPLOAD_TOO_LARGE' })
    expect(saved).toMatch(/more than one publish can/)
    expect(saved).not.toMatch(/MiB/)
    // A live error names the sizes from its own estimate, not a fixed limit.
    const estimate = { uploadBytes: 2 ** 27, maxUploadBytes: 2 ** 26 } as UploadTooLargeError['estimate']
    const live = new UploadTooLargeError(estimate)
    expect(formatPublishFailureMessage(live)).toContain(formatUploadBytes(2 ** 26))
    expect(formatPublishFailureMessage(live)).not.toMatch(/100 MiB/)
    expect(publishFailureTechnicalDetail(live)).toBe(live.message)
  })

  test('a run over the transaction limit does not promise that publishing again works', () => {
    const line = formatPublishRecordFailure({ errorMessage: developerText, errorCode: 'PUBLISH_TOO_LARGE' })
    expect(line).toMatch(/too large for one transaction/)
    expect(line).toContain('will stop the same way')
    // Seed splits a publish itself since 0.8.3, so the advice to publish drafts first is gone.
    expect(line).not.toMatch(/related drafts/)
    expect(publishRecordTechnicalDetail({ errorMessage: developerText, errorCode: 'PUBLISH_TOO_LARGE' })).toBe(developerText)
  })

  // Seed 0.8.3's unitTooLargeError messages (packages/publish/src/helpers/publishParts.ts).
  const itemTooLarge = 'Item k3Xy9aB2 is too large for one transaction (over 16000000 gas or 120000 bytes of calldata); nothing was sent.'
  const cycleTooLarge =
    'The cycle of references between k3Xy9aB2, Qz81mN0p is too large for one transaction (over 16000000 gas or 120000 bytes of calldata); nothing was sent.'

  test('one item too large on its own says so without its local id, saved or live', () => {
    const saved = formatPublishRecordFailure({ errorMessage: itemTooLarge, errorCode: 'PUBLISH_TOO_LARGE' })
    expect(saved).toMatch(/one item in this publish is too large for a transaction on its own/)
    expect(saved).toContain('Remove some of its text')
    expect(saved).not.toContain('k3Xy9aB2')
    expect(formatPublishFailureMessage(new ManagedAccountPublishError(itemTooLarge, 'PUBLISH_TOO_LARGE'))).toBe(saved)
    expect(publishRecordTechnicalDetail({ errorMessage: itemTooLarge, errorCode: 'PUBLISH_TOO_LARGE' })).toBe(itemTooLarge)
  })

  test('a cycle too large on its own names items that refer to each other', () => {
    const saved = formatPublishRecordFailure({ errorMessage: cycleTooLarge, errorCode: 'PUBLISH_TOO_LARGE' })
    expect(saved).toMatch(/items in this publish that refer to each other are too large/)
    expect(saved).not.toContain('Qz81mN0p')
    expect(formatPublishFailureMessage(new ManagedAccountPublishError(cycleTooLarge, 'PUBLISH_TOO_LARGE'))).toBe(saved)
  })

  test('the 0.8.1 attempt and upload codes get author lines, saved or live', () => {
    for (const [code, line] of [
      ['ATTESTATION_OUTCOME_UNKNOWN', /Retry checks again/],
      ['ATTESTATION_ATTEMPT_OPEN', /earlier publish/],
      ['ATTESTATION_RECORD_FAILED', /without publishing again/],
      ['UPLOAD_CHANGED_DURING_PUBLISH', /changed while it was publishing/],
    ] as const) {
      expect(formatPublishRecordFailure({ errorMessage: developerText, errorCode: code })).toMatch(line)
      expect(publishRecordTechnicalDetail({ errorMessage: developerText, errorCode: code })).toBe(developerText)
    }
    const live = new PublishUploadChangedError('html')
    expect(formatPublishFailureMessage(live)).toMatch(/changed while it was publishing/)
    expect(publishFailureTechnicalDetail(live)).toBe(live.message)
  })

  test('saved details win over the message', () => {
    expect(
      publishRecordTechnicalDetail({ errorMessage: developerText, errorCode: 'USEROP_REVERTED', errorDetails: 'stack' }),
    ).toBe('stack')
  })

  test('without a code, the message stands and has no details', () => {
    const record = { errorMessage: 'Upload refused by the gateway.' }
    expect(formatPublishRecordFailure(record)).toBe('Upload refused by the gateway.')
    expect(publishRecordTechnicalDetail(record)).toBeUndefined()
  })

  test('an unknown code keeps the message', () => {
    expect(formatPublishRecordFailure({ errorMessage: 'Set EAS failed.', errorCode: 'MANAGED_ACCOUNT_SET_EAS_FAILED' })).toBe(
      'Set EAS failed.',
    )
  })

  test('the HTML embedded-image limit is still recognised from its message', () => {
    const message = 'Too many distinct embedded images (41 > 40)'
    expect(formatPublishRecordFailure({ errorMessage: message })).toMatch(/inline images/)
    expect(publishRecordTechnicalDetail({ errorMessage: message })).toBe(message)
  })
})

describe('network failures (the browser got no response)', () => {
  const browserMessages = ['Failed to fetch', 'Load failed', 'NetworkError when attempting to fetch resource.']

  for (const message of browserMessages) {
    test(`"${message}" while attesting names the sending service and Retry`, () => {
      for (const step of ['creatingAttestations', 'creatingAttestationsDirectToEas']) {
        const line = formatPublishFailureMessage(new TypeError(message), { step, env: 'production' })
        expect(line).toMatch(/service that sends publishes/)
        expect(line).toMatch(/can’t tell yet whether this publish was sent/)
        expect(line).not.toMatch(/twin/)
        const detail = publishFailureTechnicalDetail(new TypeError(message), { step })
        expect(detail).toStartWith(message)
        expect(detail).toMatch(/bundler: /)
      }
    })

    test(`"${message}" while uploading names the Arweave upload service`, () => {
      for (const step of ['uploadingViaBundler', 'uploadingViaBundlerPhase2']) {
        const line = formatPublishFailureMessage(new TypeError(message), { step, env: 'production' })
        expect(line).toMatch(/Arweave upload service/)
        expect(line).not.toMatch(/bundler/)
        expect(publishFailureTechnicalDetail(new TypeError(message), { step })).toBe(
          `${message} (Arweave upload service)`,
        )
      }
    })
  }

  test('another step, or none, keeps the browser text', () => {
    const error = new TypeError('Failed to fetch')
    expect(formatPublishFailureMessage(error, { step: 'creatingArweaveTransactions' })).toBe('Failed to fetch')
    expect(formatPublishFailureMessage(error)).toBe('Failed to fetch')
    expect(publishFailureTechnicalDetail(error)).toBeUndefined()
  })

  test('other messages at an attesting step are left alone', () => {
    expect(formatPublishFailureMessage(new Error('Upload refused by the gateway.'), { step: 'creatingAttestations' })).toBe(
      'Upload refused by the gateway.',
    )
  })

  test('development adds the twin hint', () => {
    expect(
      formatPublishFailureMessage(new TypeError('Failed to fetch'), { step: 'creatingAttestations', env: 'development' }),
    ).toMatch(/local twin \(bun run twin:up\) is running/)
    expect(
      formatPublishRecordFailure({ errorMessage: 'Load failed', errorStep: 'uploadingViaBundler' }, { env: 'development' }),
    ).toMatch(/local twin/)
  })

  test('a saved run gets the same line from its errorStep, and its stack keeps the service', () => {
    const record = { errorMessage: 'Failed to fetch', errorStep: 'creatingAttestations', errorDetails: 'TypeError: Failed to fetch\n  at fetchWithHeaders' }
    expect(formatPublishRecordFailure(record, { env: 'production' })).toBe(
      formatPublishFailureMessage(new TypeError('Failed to fetch'), { step: 'creatingAttestations', env: 'production' }),
    )
    const detail = publishRecordTechnicalDetail(record)
    expect(detail).toMatch(/^Failed to fetch \(bundler: .+\)\n\nTypeError: Failed to fetch/)
    expect(publishRecordTechnicalDetail({ errorMessage: 'Failed to fetch', errorStep: 'uploadingViaBundler' })).toBe(
      'Failed to fetch (Arweave upload service)',
    )
  })
})

describe('coded service failures (Seed 0.8.4)', () => {
  const bundlerUrl = 'http://127.0.0.1:4337/'

  test('a bundler that got no UserOp says nothing was sent, and the detail names its URL', () => {
    const error = new PublishServiceUnreachableError('BUNDLER_UNREACHABLE', bundlerUrl, false, new TypeError('Failed to fetch'))
    const line = formatPublishFailureMessage(error, { env: 'production' })
    expect(line).toMatch(/service that sends publishes/)
    expect(line).toMatch(/wasn’t sent\. Retry sends it again/)
    expect(publishFailureTechnicalDetail(error)).toBe(`${error.message} (${bundlerUrl})`)
  })

  test('when Seed can’t tell whether the UserOp went out, Retry checks first', () => {
    for (const userOpSent of [true, undefined]) {
      const error = new PublishServiceUnreachableError('BUNDLER_UNREACHABLE', bundlerUrl, userOpSent, undefined)
      expect(formatPublishFailureMessage(error, { env: 'production' })).toMatch(/can’t tell yet whether this publish was sent/)
    }
  })

  test('an RPC that stopped answering names the network; the upload API keeps the upload line', () => {
    const rpc = new PublishServiceUnreachableError('RPC_UNREACHABLE', 'https://rpc.example/', undefined, undefined)
    expect(formatPublishFailureMessage(rpc, { env: 'production' })).toMatch(/network, so we can’t tell yet/)
    const upload = new PublishServiceUnreachableError('UPLOAD_SERVICE_UNREACHABLE', 'https://upload.example/', undefined, undefined)
    expect(formatPublishFailureMessage(upload, { env: 'production' })).toMatch(/Arweave upload service/)
  })

  test('the code wins over the step, and development adds the twin hint', () => {
    const error = new PublishServiceUnreachableError('UPLOAD_SERVICE_UNREACHABLE', 'https://upload.example/', undefined, undefined)
    expect(formatPublishFailureMessage(error, { step: 'creatingAttestations', env: 'development' })).toMatch(
      /Arweave upload service.*local twin/,
    )
  })

  test('a saved run reads the same line from its code and errorService', () => {
    const error = new PublishServiceUnreachableError('BUNDLER_UNREACHABLE', bundlerUrl, false, undefined)
    const record = {
      errorMessage: error.message,
      errorCode: 'BUNDLER_UNREACHABLE',
      errorService: JSON.stringify({ url: bundlerUrl, userOpSent: false }),
      errorDetails: 'PublishServiceUnreachableError\n  at send',
    }
    expect(formatPublishRecordFailure(record, { env: 'production' })).toBe(
      formatPublishFailureMessage(error, { env: 'production' }),
    )
    expect(publishRecordTechnicalDetail(record)).toBe(`${error.message} (${bundlerUrl})\n\n${record.errorDetails}`)
    expect(publishRecordTechnicalDetail({ ...record, errorDetails: undefined })).toBe(`${error.message} (${bundlerUrl})`)
  })

  test('a saved run with no errorService still gets its code’s line', () => {
    expect(
      formatPublishRecordFailure({ errorMessage: 'x', errorCode: 'RPC_UNREACHABLE', errorService: 'not json' }, { env: 'production' }),
    ).toMatch(/can’t tell yet/)
  })

  test('a gas estimate the node couldn’t make says nothing was sent', () => {
    const error = new PublishGasError('estimate timed out', 'GAS_ESTIMATE_UNAVAILABLE', '0x0000000000000000000000000000000000000001')
    expect(formatPublishFailureMessage(error)).toMatch(/before anything was sent.*Retry tries again/)
    expect(publishFailureTechnicalDetail(error)).toBe('estimate timed out')
    expect(formatPublishRecordFailure({ errorMessage: 'estimate timed out', errorCode: 'GAS_ESTIMATE_UNAVAILABLE' })).toBe(
      formatPublishFailureMessage(error),
    )
  })
})

describe('a line on a page with no Retry', () => {
  test.each([
    ['ATTESTATION_OUTCOME_UNKNOWN', undefined],
    ['ATTESTATION_ATTEMPT_OPEN', undefined],
    ['ATTESTATION_RECORD_FAILED', undefined],
    ['GAS_ESTIMATE_UNAVAILABLE', undefined],
    ['BUNDLER_UNREACHABLE', '{"userOpSent":false}'],
    ['BUNDLER_UNREACHABLE', '{}'],
  ])('%s %s loses what Retry does and keeps the rest', (errorCode, errorService) => {
    const line = formatPublishRecordFailure({ errorMessage: 'x', errorCode, errorService }, { env: 'development' })
    expect(line).toMatch(/\bRetry\b/)
    const without = withoutRetrySentences(line)
    expect(without).not.toMatch(/\bRetry\b/)
    expect(without).toMatch(/^.{30,}\.$/)
    expect(line.startsWith(without.slice(0, 30))).toBe(true)
    if (errorService) expect(without).toContain('In development, check that the local twin')
  })

  test('a line that never named Retry is unchanged', () => {
    const line = formatPublishRecordFailure({ errorMessage: 'x', errorCode: 'USEROP_REVERTED' })
    expect(withoutRetrySentences(line)).toBe(line)
  })
})

describe('the upload allowance (0354)', () => {
  const words = 'This publish needs 12 MB and you have 4 MB left. Nothing was uploaded.'

  test('a publish refused before it uploads shows the reason alone, live or saved', () => {
    const error = new PublishNotAuthorizedError('seed-1', new Error(words))
    expect(formatPublishFailureMessage(error)).toBe(words)
    expect(formatPublishRecordFailure({ errorMessage: error.message })).toBe(words)
  })

  test('a refused upload says why instead of its status', () => {
    for (const [status, line] of [
      [401, 'This publish was started too long ago to finish. Publish again.'],
      [402, 'This publish is larger than what is left of your publishing allowance.'],
      [429, 'There have been too many uploads for now. Try again in an hour.'],
    ] as const) {
      const text = `Batch upload failed: ${status}`
      expect(formatPublishFailureMessage(new Error(text))).toBe(line)
      expect(formatPublishRecordFailure({ errorMessage: text })).toBe(line)
      expect(publishRecordTechnicalDetail({ errorMessage: text })).toBe(text)
    }
  })

  test('any other upload failure is unchanged', () => {
    expect(formatPublishFailureMessage(new Error('Batch upload failed: 500'))).toBe('Batch upload failed: 500')
  })
})
