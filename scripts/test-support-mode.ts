import assert from 'node:assert/strict'

// sessionStorage and a location for the token capture, as a browser tab has them.
const store = new Map<string, string>()
const g = globalThis as Record<string, unknown>
g.sessionStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
}
let replaced: string | null = null
g.window = {
  location: { hash: '', pathname: '/auto-publish/7', search: '' },
  history: { replaceState: (_s: unknown, _t: string, url: string) => (replaced = url) },
}

const { decodeSupportTokenClaims } = await import('../packages/app/src/helpers/jwtPayload')
const { captureSupportToken, readSupportToken, clearSupportToken } = await import(
  '../packages/app/src/support/supportToken'
)
const { ownerRows } = await import('../packages/app/src/helpers/supportOwnerRecords')
const { supportRefusalFor } = await import('../packages/app/src/support/supportCopy')
const { ApiError } = await import('../packages/app/src/helpers/permapressApi')
const { supportErrorSentence, supportLine } = await import('../packages/app/src/support/supportCopy')

function token(payload: Record<string, unknown>): string {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
  return `${b64({ alg: 'HS256' })}.${b64(payload)}.sig`
}

const OWNER = '0x00000000000000000000000000000000000000A1'
const exp = Math.floor(Date.now() / 1000) + 3600
const support = token({ typ: 'support', sub: 'staff:3', act_for: OWNER, exp })

// Claims: only a support token has them.
assert.deepEqual(decodeSupportTokenClaims(support), { actFor: OWNER.toLowerCase(), exp })
assert.equal(decodeSupportTokenClaims(token({ sub: OWNER, exp })), null)
assert.equal(decodeSupportTokenClaims('not a token'), null)

// Capture keeps the token for the tab and takes it off the URL.
;(g.window as { location: { hash: string } }).location.hash = `#support=${support}`
captureSupportToken()
assert.equal(replaced, '/auto-publish/7')
assert.equal(readSupportToken(), support)
// Expired: not read.
assert.equal(readSupportToken((exp + 1) * 1000), null)
clearSupportToken()
assert.equal(readSupportToken(), null)

// A billing token in the fragment is dropped from the URL but never kept.
replaced = null
;(g.window as { location: { hash: string } }).location.hash = `#support=${token({ sub: OWNER, exp })}`
captureSupportToken()
assert.equal(replaced, '/auto-publish/7')
assert.equal(readSupportToken(), null)

// Owner records: query filters by attester; names come from the record's data.
const rows = ownerRows([
  { seedUid: '0xp1', data: { name: 'The Ledger' } },
  { seedUid: '0xi1', data: { displayName: 'Ada Byline' } },
  { seedUid: '0xp3', data: { name: '  ' } },
])
assert.deepEqual(
  rows.map((r) => [r.seedUid, r.name, r.displayName]),
  [
    ['0xp1', 'The Ledger', 'The Ledger'],
    ['0xi1', 'Ada Byline', 'Ada Byline'],
    ['0xp3', undefined, undefined],
  ],
)
assert.equal('seedLocalId' in rows[0]!, false)

// Refusals: access off and an ended session make the page read-only; other errors don't.
assert.equal(supportRefusalFor(new Error('support_access_off')), 'access_off')
assert.equal(supportRefusalFor(new ApiError('any words', 401)), 'ended')
assert.equal(supportRefusalFor(new ApiError('Request failed (503)', 503)), null)
assert.equal(supportRefusalFor(new Error('support_feed_is_on')), null)
assert.match(supportErrorSentence('support_feed_is_on') ?? '', /^This feed is on\./)
assert.equal(supportErrorSentence('Premium required'), null)
assert.equal(supportLine(OWNER), 'Editing for 0x0000…00A1. Changes are recorded.')

console.log('support-mode: ok')
