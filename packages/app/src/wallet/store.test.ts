import { beforeEach, expect, mock, test } from 'bun:test'
import type { WalletSession } from './types'

let choseDisconnect = false
mock.module('~/helpers/syncInAppWalletAuthToken', () => ({ readUserChoseDisconnect: () => choseDisconnect }))

const { getWalletState, resetWalletState, setWalletState, subscribeWallet } = await import('./store')

const session = { kind: 'seed-account', address: '0xada' } as WalletSession

beforeEach(() => {
  choseDisconnect = false
  resetWalletState()
})

test('before a provider has said anything, a session may still come back', () => {
  expect(getWalletState()).toEqual({ status: 'restoring', session: null })
})

test('after signing out in this tab, nothing comes back', () => {
  choseDisconnect = true
  resetWalletState()
  expect(getWalletState()).toEqual({ status: 'signed-out', session: null })
})

test('a listener hears each change once, and none after it stops', () => {
  let heard = 0
  const stop = subscribeWallet(() => heard++)
  setWalletState({ status: 'signed-in', session })
  setWalletState({ status: 'signed-in', session })
  expect(heard).toBe(1)
  setWalletState({ status: 'signed-out', session: null })
  expect(heard).toBe(2)
  stop()
  setWalletState({ status: 'signed-in', session })
  expect(heard).toBe(2)
})

test('a reset drops the session and says so', () => {
  setWalletState({ status: 'signed-in', session })
  let heard = 0
  const stop = subscribeWallet(() => heard++)
  resetWalletState()
  stop()
  expect(getWalletState().session).toBeNull()
  expect(heard).toBe(1)
})
