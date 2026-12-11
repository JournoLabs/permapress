// G04-12: a wallet restored before the LogRocket SDK finishes loading still tags the session.
import { expect, mock, test } from 'bun:test'

const identified: string[] = []
mock.module('logrocket', () => ({
  default: {
    init: () => {},
    identify: (uid: string) => identified.push(uid),
  },
}))

process.env.VITE_LOGROCKET_APP_ID = 'org/app'
const { initLogRocket, identifyLogRocketUser } = await import('./logRocket')

test('identify waits for an init that is still loading', async () => {
  const init = initLogRocket()
  const identify = identifyLogRocketUser('0xabc', { address: '0xABC' })
  await Promise.all([init, identify])
  expect(identified).toEqual(['0xabc'])
})
