import { afterEach, describe, expect, mock, test } from 'bun:test'

const isSmartWalletDeployedMock = mock(async (..._args: unknown[]) => true)
const readIsAdminMock = mock(async (..._args: unknown[]) => true)

mock.module('thirdweb', () => ({
  getContract: (options: { address: string }) => ({ address: options.address }),
  readContract: (...args: unknown[]) => readIsAdminMock(...args),
}))

mock.module('@seedprotocol/publish/thirdweb', () => ({
  getClient: () => ({}),
  isSmartWalletDeployed: (...args: unknown[]) => isSmartWalletDeployedMock(...args),
}))

mock.module('~/wallet/thirdweb/appChain', () => ({
  getAppChain: () => ({ id: 31337 }),
}))

const MANAGED = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
const WALLET = '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'

afterEach(() => {
  isSmartWalletDeployedMock.mockClear()
  readIsAdminMock.mockClear()
  isSmartWalletDeployedMock.mockImplementation(async () => true)
  readIsAdminMock.mockImplementation(async () => true)
})

describe('readManagedAccountAdminStatus', () => {
  test('returns inactive without reading isAdmin when the account is undeployed', async () => {
    isSmartWalletDeployedMock.mockImplementationOnce(async () => false)
    const { readManagedAccountAdminStatus } = await import('./modularSignerActivation')
    await expect(readManagedAccountAdminStatus(MANAGED, WALLET)).resolves.toEqual({ admin: false })
    expect(readIsAdminMock).not.toHaveBeenCalled()
  })

  test('reads isAdmin for the wallet when the account is deployed', async () => {
    const { readManagedAccountAdminStatus } = await import('./modularSignerActivation')
    await expect(readManagedAccountAdminStatus(MANAGED, WALLET)).resolves.toEqual({ admin: true })
    expect(readIsAdminMock).toHaveBeenCalledWith({
      contract: { address: MANAGED },
      method: 'function isAdmin(address signer) view returns (bool)',
      params: [WALLET],
    })
  })

  test('returns inactive when deployed and isAdmin is false', async () => {
    readIsAdminMock.mockImplementationOnce(async () => false)
    const { readManagedAccountAdminStatus } = await import('./modularSignerActivation')
    await expect(readManagedAccountAdminStatus(MANAGED, WALLET)).resolves.toEqual({ admin: false })
  })

  test('throws when the bytecode read fails', async () => {
    isSmartWalletDeployedMock.mockImplementationOnce(async () => {
      throw new Error('RPC timeout')
    })
    const { readManagedAccountAdminStatus } = await import('./modularSignerActivation')
    await expect(readManagedAccountAdminStatus(MANAGED, WALLET)).rejects.toThrow('RPC timeout')
    expect(readIsAdminMock).not.toHaveBeenCalled()
  })
})
