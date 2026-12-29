// Thirdweb doesn't export its message builder, so this reads what `signLoginPayload` asks an account
// to sign. The API's `create_login_message` is a port of the same function.
import { expect, test } from 'bun:test'
import { signLoginPayload } from 'thirdweb/auth'
import { createLoginMessage, type LoginPayload } from '~/wallet/loginMessage'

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

type Signing = Parameters<typeof signLoginPayload>[0]

async function thirdwebMessage(payload: LoginPayload): Promise<unknown> {
  const asked: unknown[] = []
  const account = {
    address: payload.address,
    signMessage: async ({ message }: { message: unknown }) => {
      asked.push(message)
      return '0x'
    },
  }
  await signLoginPayload({ payload, account } as unknown as Signing)
  expect(asked).toHaveLength(1)
  return asked[0]
}

const without = (key: keyof LoginPayload): LoginPayload => {
  const rest = { ...payload }
  delete rest[key]
  return rest
}

const cases: [string, LoginPayload][] = [
  ['every field the API sends', payload],
  ['no statement', without('statement')],
  ['an empty statement', { ...payload, statement: '' }],
  ['no uri', without('uri')],
  ['no chain_id', without('chain_id')],
  ['no invalid_before', without('invalid_before')],
  ['resources', { ...payload, resources: ['https://example.com/a', 'https://example.com/b'] }],
]

test.each(cases)('signs what Thirdweb signs: %s', async (_name, payload) => {
  expect(createLoginMessage(payload)).toBe((await thirdwebMessage(payload)) as string)
})
