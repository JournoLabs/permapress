import { expect, test } from 'bun:test'
import { createLoginMessage, type LoginPayload } from './loginMessage'

const payload: LoginPayload = {
  domain: 'app.example.com',
  address: '0xAbC',
  statement: 'Please sign in.',
  uri: 'app.example.com',
  version: '1',
  chain_id: '11155420',
  nonce: 'n1',
  issued_at: '2026-12-28T00:00:00.000Z',
  expiration_time: '2026-12-28T00:10:00.000Z',
  invalid_before: '2026-12-27T23:50:00.000Z',
}

test('the message is the one the API rebuilds from the payload', () => {
  expect(createLoginMessage(payload)).toBe(
    'app.example.com wants you to sign in with your Ethereum account:\n0xAbC\n\nPlease sign in.\n\n' +
      'URI: app.example.com\nVersion: 1\nChain ID: 11155420\nNonce: n1\n' +
      'Issued At: 2026-12-28T00:00:00.000Z\nExpiration Time: 2026-12-28T00:10:00.000Z\n' +
      'Not Before: 2026-12-27T23:50:00.000Z',
  )
})

test('without a statement there is one empty line fewer', () => {
  const start = 'app.example.com wants you to sign in with your Ethereum account:\n0xAbC\n\n\nURI: app.example.com\n'
  expect(createLoginMessage({ ...payload, statement: '' })).toStartWith(start)
  expect(createLoginMessage({ ...payload, statement: undefined })).toStartWith(start)
})
