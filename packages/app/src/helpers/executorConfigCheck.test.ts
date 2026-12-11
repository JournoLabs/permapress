import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test'

const FACTORY = '0xffffffffffffffffffffffffffffffffffffffff'
const EXECUTOR = '0x80562aeEe4F16473779b1474D8D32d114D302e94'
const OLD_EXECUTOR = '0x043462304114da543add6B693c686B7d98865F3E'

let factoryExecutor: string | null = EXECUTOR
let publishConfig: { modularAccountModuleContract?: string; thirdwebAccountFactoryAddress?: string } = {}

const readFactorySeedExecutorMock = mock(async (_factory: string) =>
  factoryExecutor ? { executor: factoryExecutor, eas: '0x4200000000000000000000000000000000000021' } : null,
)

mock.module('@seedprotocol/publish', () => ({
  getPublishConfig: () => publishConfig,
  readFactorySeedExecutor: (factory: string) => readFactorySeedExecutorMock(factory),
}))

mock.module('~/helpers/chain', () => ({
  getAppChain: () => ({ id: 11155420 }),
}))

const errorSpy = spyOn(console, 'error').mockImplementation(() => {})
const warnSpy = spyOn(console, 'warn').mockImplementation(() => {})

afterEach(() => {
  factoryExecutor = EXECUTOR
  publishConfig = {}
  readFactorySeedExecutorMock.mockClear()
  errorSpy.mockClear()
  warnSpy.mockClear()
})

describe('warnOnExecutorConfigMismatch', () => {
  test('stays quiet when the configured executor matches, ignoring case', async () => {
    publishConfig = { thirdwebAccountFactoryAddress: FACTORY, modularAccountModuleContract: EXECUTOR.toLowerCase() }
    const { warnOnExecutorConfigMismatch } = await import('./executorConfigCheck')
    await warnOnExecutorConfigMismatch()
    expect(readFactorySeedExecutorMock).toHaveBeenCalledWith(FACTORY)
    expect(errorSpy).not.toHaveBeenCalled()
  })

  test('names both addresses when the configured executor is stale', async () => {
    publishConfig = { thirdwebAccountFactoryAddress: FACTORY, modularAccountModuleContract: OLD_EXECUTOR }
    const { warnOnExecutorConfigMismatch } = await import('./executorConfigCheck')
    await warnOnExecutorConfigMismatch()
    expect(errorSpy).toHaveBeenCalledTimes(1)
    const message = String(errorSpy.mock.calls[0]![0])
    expect(message).toContain(OLD_EXECUTOR)
    expect(message).toContain(EXECUTOR)
  })

  test('reports an unset executor', async () => {
    publishConfig = { thirdwebAccountFactoryAddress: FACTORY }
    const { warnOnExecutorConfigMismatch } = await import('./executorConfigCheck')
    await warnOnExecutorConfigMismatch()
    expect(String(errorSpy.mock.calls[0]![0])).toContain('(unset)')
  })

  test('skips the check when the factory has no executor extension', async () => {
    factoryExecutor = null
    publishConfig = { thirdwebAccountFactoryAddress: FACTORY, modularAccountModuleContract: OLD_EXECUTOR }
    const { warnOnExecutorConfigMismatch } = await import('./executorConfigCheck')
    await warnOnExecutorConfigMismatch()
    expect(errorSpy).not.toHaveBeenCalled()
  })

  test('warns instead of throwing when the read fails', async () => {
    readFactorySeedExecutorMock.mockImplementationOnce(async () => {
      throw new Error('RPC timeout')
    })
    publishConfig = { thirdwebAccountFactoryAddress: FACTORY, modularAccountModuleContract: OLD_EXECUTOR }
    const { warnOnExecutorConfigMismatch } = await import('./executorConfigCheck')
    await expect(warnOnExecutorConfigMismatch()).resolves.toBeUndefined()
    expect(errorSpy).not.toHaveBeenCalled()
    expect(warnSpy).toHaveBeenCalledTimes(1)
  })
})
