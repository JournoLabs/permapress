import assert from 'node:assert/strict'
import type { FieldMapping } from '@seedprotocol/mapping'
import { feedPipelineWriteBody } from '../packages/app/src/helpers/autoPublishApi'
import {
  canShowPersistActions,
  confirmCopy,
  identitiesFromLookup,
  listUnsealedRecords,
  mappingsForPipeline,
  recordsRunLabel,
  runFeedMapFirstPublish,
  savedStatusNote,
  standInSentence,
  type FeedMapPublishRecord,
} from '../packages/app/src/helpers/feedMapFirstPublish'
import {
  deletedToast,
  deleteFailedFact,
  deleteRefusedFact,
  PAUSED_FACT,
  feedMapDescription,
  feedMapTitle,
  lastErrorFact,
  isPremiumEnded,
  NOT_CHECKED_FACT,
  isKeyExposed,
  KEY_EXPOSED_FACT,
  offStatusLine,
  pipelineStatusLine,
  premiumEndedFact,
  supportChangedFact,
  disconnectFailedFact,
  PREMIUM_ENDED_LIST_FACT,
  pipelineOnFact,
} from '../packages/app/src/helpers/feedPipelineFacts'
import {
  isRunInFlight,
  checkAgainFact,
  nextCheckAt,
  queuePlaces,
  runRowState,
  runPageUrl,
  runsEmptyCopy,
} from '../packages/app/src/helpers/feedRunRows'
import {
  heldAuthorFact,
  holdsForAssign,
  republishDefault,
  unassignedAuthorFact,
  parseUnassignedAuthor,
  unassignedAuthorBody,
  unassignedNamesFact,
} from '../packages/app/src/helpers/unassignedAuthor'
import type { FeedPipelineResponse } from '../packages/app/src/helpers/autoPublishApi'

const publicationDraft: FeedMapPublishRecord = {
  kind: 'publication',
  name: 'The Ledger',
  seedLocalId: 'pub_local',
}
const identityDraft: FeedMapPublishRecord = {
  kind: 'identity',
  name: 'Mira Chen',
  seedLocalId: 'id_local',
}

const authorsMapped: FieldMapping[] = [
  { sourceId: 'rss-title', propertyName: 'title' },
  {
    sourceId: 'rss-author',
    propertyName: 'authors',
    resolve: 'lookup',
    lookup: { entries: [{ value: 'Mira Chen', refs: ['id_local'] }] },
  },
]

const authorsUnbound: FieldMapping[] = [
  { sourceId: 'rss-title', propertyName: 'title' },
  { sourceId: 'rss-author', propertyName: 'authors', resolve: 'lookup' },
]

const titleOnly: FieldMapping[] = [{ sourceId: 'rss-title', propertyName: 'title' }]

assert.deepEqual(
  listUnsealedRecords({
    publication: { name: 'The Ledger', seedLocalId: 'pub_local' },
    identities: [{ displayName: 'Mira Chen', seedLocalId: 'id_local' }],
  }),
  [publicationDraft, identityDraft],
)

assert.deepEqual(
  listUnsealedRecords({
    publication: { name: 'The Ledger', seedLocalId: 'pub_local', seedUid: 'pub_uid' },
    identities: [{ displayName: 'Mira Chen', seedLocalId: 'id_local' }],
  }),
  [identityDraft],
)

assert.deepEqual(
  listUnsealedRecords({
    publication: { name: 'The Ledger', seedLocalId: 'pub_local', seedUid: 'pub_uid' },
    identities: [
      { displayName: 'Mira Chen', seedLocalId: 'id_local', seedUid: 'id_uid' },
    ],
  }),
  [],
)

// A name nobody assigned is a choice on the pipeline, not a gate on Save (0184).
assert.deepEqual(parseUnassignedAuthor({}), { mode: 'hold' })
assert.deepEqual(parseUnassignedAuthor({ unassignedAuthor: 'as_identity' }), { mode: 'hold' })
assert.deepEqual(
  parseUnassignedAuthor({
    unassignedAuthor: 'as_identity',
    unassignedAuthorRef: ' 0xstaff ',
    unassignedAuthorName: 'Saltline Staff',
  }),
  { mode: 'as_identity', ref: '0xstaff', name: 'Saltline Staff' },
)
assert.deepEqual(unassignedAuthorBody({ mode: 'name_only' }), { unassignedAuthor: 'name_only' })
assert.equal(unassignedNamesFact(0, { mode: 'hold' }), null)
assert.equal(
  unassignedNamesFact(3, { mode: 'hold' }),
  '3 names aren’t assigned yet; their items will be held for you when they arrive.',
)
assert.equal(
  unassignedNamesFact(1, { mode: 'as_identity', ref: '0xstaff', name: 'Saltline Staff' }),
  '1 name isn’t assigned yet; their items will publish as Saltline Staff.',
)
assert.equal(heldAuthorFact(0), '')
assert.equal(heldAuthorFact(2), ' 2 items are waiting for you to say who wrote them.')

assert.equal(
  canShowPersistActions({ publicationNamed: true, hasMappings: true }),
  true,
)
assert.equal(
  canShowPersistActions({ publicationNamed: true, hasMappings: false }),
  false,
)

const saveCopy = confirmCopy({
  records: [publicationDraft, identityDraft],
  intent: 'save',
  publicationName: 'The Ledger',
})
assert.equal(saveCopy.needsConfirm, true)
assert.equal(saveCopy.title, 'Publish 2 records')
assert.equal(saveCopy.confirmLabel, 'Publish and save')
assert.match(saveCopy.body[0] ?? '', /The Ledger/)
assert.match(saveCopy.body[0] ?? '', /Mira Chen/)

const turnOnCopy = confirmCopy({
  records: [publicationDraft, identityDraft],
  intent: 'turnOn',
})
assert.equal(turnOnCopy.title, 'Publish 2 records and turn on')
assert.equal(turnOnCopy.confirmLabel, 'Publish and turn on')
assert.match(turnOnCopy.body.join(' '), /Existing feed items will not/)

const oneCopy = confirmCopy({ records: [publicationDraft], intent: 'save' })
assert.equal(oneCopy.title, 'Publish The Ledger')

const skipCopy = confirmCopy({
  records: [
    { ...publicationDraft, seedUid: 'pub_uid' },
    { ...identityDraft, seedUid: 'id_uid' },
  ],
  intent: 'turnOn',
})
assert.equal(skipCopy.needsConfirm, false)

const fromLookup = identitiesFromLookup(authorsMapped, [
  { displayName: 'Mira Chen', seedLocalId: 'id_local' },
])
assert.equal(fromLookup[0]?.seedLocalId, 'id_local')

assert.equal(
  recordsRunLabel(
    { index: 2, total: 2, record: identityDraft },
    'Uploading',
  ),
  '2 of 2 · Mira Chen · Uploading',
)

assert.equal(
  runsEmptyCopy({
    pipelineEnabled: true,
    hasPublication: true,
    hasPublicationUid: true,
  }),
  'Waiting for a new item. Items already in the feed when you turned this on are not published.',
)

// Without Premium, Run test and Turn on aren't drawn, so the empty copy doesn't name them (0222).
assert.equal(
  runsEmptyCopy({
    pipelineEnabled: false,
    hasPublication: true,
    hasPublicationUid: true,
    canWrite: false,
  }),
  'No runs yet.',
)

type UpsertCall = {
  publicationSeedUid: string
  mappingDocument: { mappings: FieldMapping[] }
  enabled: boolean
  id: number
}

async function scriptedPublish(opts: {
  intent: 'save' | 'turnOn'
  records: FeedMapPublishRecord[]
  mappings: FieldMapping[]
  publicationSeedUid?: string
  failAt?: string
  publishLog?: string[]
}) {
  const published: string[] = []
  const upserts: UpsertCall[] = []
  let enrolled = false
  const publishLog = opts.publishLog ?? published
  try {
    const result = await runFeedMapFirstPublish({
      intent: opts.intent,
      records: opts.records,
      mappings: opts.mappings,
      publicationSeedUid: opts.publicationSeedUid,
      publicationNamed: true,
      publishOne: async (record) => {
        publishLog.push(record.seedLocalId)
        if (opts.failAt && record.seedLocalId === opts.failAt) {
          throw new Error(`failed ${record.name}`)
        }
        return { seedUid: `${record.kind}_uid` }
      },
      enroll: async () => {
        enrolled = true
      },
      upsertPipeline: async (input) => {
        const saved = { ...input, id: 17 }
        upserts.push(saved)
        return saved
      },
    })
    return { result, upserts, enrolled, publishLog, error: null as string | null }
  } catch (err) {
    return {
      result: null,
      upserts,
      enrolled,
      publishLog,
      error: err instanceof Error ? err.message : String(err),
    }
  }
}

{
  const { result, upserts, enrolled, publishLog, error } = await scriptedPublish({
    intent: 'save',
    records: [publicationDraft, identityDraft],
    mappings: authorsMapped,
  })
  assert.equal(error, null)
  assert.deepEqual(publishLog, ['pub_local', 'id_local'])
  assert.equal(enrolled, false)
  assert.equal(result?.enabled, false)
  assert.equal(result?.publicationSeedUid, 'publication_uid')
  assert.equal(result?.pipelineId, 17)
  // The write's response is the saved pipeline; the page shows it without a re-read (G18-09).
  assert.equal(result?.saved, upserts[0])
  assert.equal(upserts.length, 1)
  assert.equal(upserts[0]?.enabled, false)
  const authors = upserts[0]?.mappingDocument.mappings.find(
    (mapping) => mapping.propertyName === 'authors',
  )
  assert.deepEqual(authors?.lookup?.entries, [
    { value: 'Mira Chen', refs: ['identity_uid'] },
  ])
}

// Try again after the identity failed (0242): the publication arrives with the uid the first
// try got. It isn't published again, and the write still names it and swaps its refs.
{
  const { result, upserts, publishLog, error } = await scriptedPublish({
    intent: 'save',
    records: [{ ...publicationDraft, seedUid: 'pub_first_try' }, identityDraft],
    mappings: authorsMapped,
  })
  assert.equal(error, null)
  assert.deepEqual(publishLog, ['id_local'])
  assert.equal(result?.publicationSeedUid, 'pub_first_try')
  assert.equal(upserts[0]?.publicationSeedUid, 'pub_first_try')
  assert.deepEqual(result?.published.map((record) => record.seedLocalId), ['id_local'])
}

{
  const { result, upserts, enrolled, error } = await scriptedPublish({
    intent: 'turnOn',
    records: [publicationDraft, identityDraft],
    mappings: authorsMapped,
  })
  assert.equal(error, null)
  assert.equal(enrolled, true)
  assert.equal(result?.enabled, true)
  assert.equal(upserts[0]?.enabled, true)
}

{
  const { result, upserts, enrolled, publishLog, error } = await scriptedPublish({
    intent: 'turnOn',
    records: [identityDraft],
    mappings: authorsMapped,
    publicationSeedUid: 'already_pub',
  })
  assert.equal(error, null)
  assert.deepEqual(publishLog, ['id_local'])
  assert.equal(enrolled, true)
  assert.equal(result?.publicationSeedUid, 'already_pub')
  assert.equal(upserts.length, 1)
}

{
  const publishLog: string[] = []
  const { result, upserts, enrolled, error } = await scriptedPublish({
    intent: 'turnOn',
    records: [],
    mappings: titleOnly,
    publicationSeedUid: 'already_pub',
    publishLog,
  })
  assert.equal(error, null)
  assert.deepEqual(publishLog, [])
  assert.equal(enrolled, true)
  assert.equal(result?.enabled, true)
  assert.equal(upserts.length, 1)
}

{
  // An authors map with no entries saves; its names follow the 0184 choice.
  const { upserts, error } = await scriptedPublish({
    intent: 'save',
    records: [publicationDraft],
    mappings: authorsUnbound,
  })
  assert.equal(error, null)
  assert.equal(upserts.length, 1)
}

{
  const { result, upserts, enrolled, error } = await scriptedPublish({
    intent: 'save',
    records: [publicationDraft],
    mappings: titleOnly,
  })
  assert.equal(error, null)
  assert.equal(enrolled, false)
  assert.equal(result?.publicationSeedUid, 'publication_uid')
  assert.equal(upserts.length, 1)
}

{
  const { upserts, enrolled, publishLog, error } = await scriptedPublish({
    intent: 'turnOn',
    records: [publicationDraft, identityDraft],
    mappings: authorsMapped,
    failAt: 'id_local',
  })
  assert.equal(error, 'failed Mira Chen')
  assert.deepEqual(publishLog, ['pub_local', 'id_local'])
  assert.equal(enrolled, false)
  assert.equal(upserts.length, 0)
}

{
  const swapped = mappingsForPipeline(authorsMapped, new Map([['id_local', 'id_uid']]))
  assert.equal(swapped.sourceKind, 'rss')
  assert.deepEqual(swapped.mappings[1]?.lookup?.entries, [
    { value: 'Mira Chen', refs: ['id_uid'] },
  ])
}

assert.equal(
  savedStatusNote({
    published: [
      { ...publicationDraft, seedUid: 'p' },
      { ...identityDraft, seedUid: 'i' },
    ],
  }),
  'The Ledger and Mira Chen published · Saved · paused.',
)

// While on, the status line says how often the feed is checked (0151).
const polled = '2026-10-01T12:56:27Z'
const polledAt = new Date(polled).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
const onSince = new Date('2026-10-01T12:54:27Z').toLocaleString()
assert.equal(
  pipelineOnFact({ connectedAt: '2026-10-01T12:54:27Z', lastPolledAt: polled, pollIntervalMinutes: 10 }),
  `On since ${onSince}. Checks the feed every 10 minutes; last checked at ${polledAt}. A new item appears in Runs after the next check.`,
)
assert.equal(
  pipelineOnFact({ connectedAt: null, lastPolledAt: null, pollIntervalMinutes: 1 }),
  'On. Checks the feed every minute; not checked yet. A new item appears in Runs after the next check.',
)
// No schedule on the server: say only what was observed.
assert.equal(
  pipelineOnFact({ connectedAt: null, lastPolledAt: null, pollIntervalMinutes: null }),
  'On. Not checked yet. A new item appears in Runs after the next check.',
)
assert.match(PAUSED_FACT, /while paused will not be published/)
assert.equal(savedStatusNote({ published: [] }), 'Saved · paused.')

// The page says what it does (0142).
assert.equal(feedMapTitle({ channelTitle: ' The Ledger ', feedUrl: '' }), 'From The Ledger')
assert.equal(feedMapTitle({ channelTitle: null, feedUrl: 'https://www.example.com/rss' }), 'From example.com')
assert.equal(feedMapTitle({ channelTitle: null, feedUrl: 'not a url' }), 'From a feed')
assert.equal(
  feedMapDescription({ publicationName: 'The Ledger', whenActive: true, enabled: false }),
  'New items that pass When become posts in The Ledger. Nothing publishes until you turn it on.',
)
assert.equal(
  feedMapDescription({ publicationName: '', whenActive: false, enabled: true }),
  'New items become posts in the publication you choose.',
)
assert.equal(
  lastErrorFact({ lastError: 'HTTP 500', lastPolledAt: polled }),
  `Couldn’t read the feed at ${polledAt}: HTTP 500`,
)
assert.equal(lastErrorFact({ lastError: 'HTTP 500', lastPolledAt: null }), 'Couldn’t read the feed: HTTP 500')

// Check now opens again after the server's cooldown, counting scheduled polls (0152).
const checkedAt = new Date('2026-10-01T13:00:00Z')
assert.equal(
  nextCheckAt({ lastPolledAt: checkedAt.toISOString(), checkCooldownSeconds: 120 }, new Date('2026-10-01T13:01:00Z'))?.toISOString(),
  '2026-10-01T13:02:00.000Z',
)
assert.equal(
  nextCheckAt({ lastPolledAt: checkedAt.toISOString(), checkCooldownSeconds: 120 }, new Date('2026-10-01T13:02:00Z')),
  null,
)
assert.equal(nextCheckAt({ lastPolledAt: null, checkCooldownSeconds: 120 }), null)
assert.equal(nextCheckAt({ lastPolledAt: checkedAt.toISOString() }), null)
assert.match(checkAgainFact(new Date('2026-10-01T13:02:00Z')), /^You can check again at .+\.$/)

// Run rows (0153): the word carries the state; Try again only when the server can do it.
// Queued for the one-at-a-time worker, with Cancel; Publishing… once it starts (0248).
assert.deepEqual(
  runRowState({ status: 'awaiting_signer', error: null }, true, { queuePlace: { index: 2, total: 5 } }),
  {
    kind: 'queued',
    label: 'Queued',
    detail: '2 of 5 in this feed',
    canRetry: false,
    retryFact: null,
    heldAuthor: null,
    canCancel: true,
    eyebrow: null,
  },
)
assert.deepEqual(runRowState({ status: 'publishing', error: null }, true), {
  kind: 'active',
  label: 'Publishing…',
  detail: null,
  canRetry: false,
  retryFact: null,
  heldAuthor: null,
  canCancel: false,
  eyebrow: null,
})
{
  const places = queuePlaces([
    { id: 3, status: 'awaiting_signer', queuedAt: '2026-10-28T10:00:02Z' },
    { id: 9, status: 'awaiting_signer', queuedAt: '2026-10-28T10:00:01Z' },
    { id: 4, status: 'publishing', queuedAt: '2026-10-28T10:00:00Z' },
    { id: 5, status: 'held', queuedAt: null },
  ])
  assert.deepEqual(places.get(9), { index: 1, total: 2 })
  assert.deepEqual(places.get(3), { index: 2, total: 2 })
  assert.equal(places.has(4), false)
}
assert.equal(runRowState({ status: 'sealed', error: null }, true).kind, 'published')

// runPageUrl (0182): only a published run with a uid, an unrevoked post and a host has a page.
{
  const uid = '0xB67BDDBDC3336CB4D00B79F7848A12BF69915319F0FE39E9748213B9E5B54502'
  const sealed = { status: 'sealed', seedUid: uid, itemTitle: 'The Bond That Built Nothing' }
  assert.equal(
    runPageUrl(sealed, 'https://permapress.xyz'),
    'https://permapress.xyz/posts/the-bond-that-built-nothing-b67bddbd',
  )
  assert.equal(runPageUrl(sealed, null), null)
  assert.equal(runPageUrl(sealed, 'https://permapress.xyz', true), null)
  assert.equal(runPageUrl({ ...sealed, status: 'awaiting_signer' }, 'https://permapress.xyz'), null)
  assert.equal(runPageUrl({ ...sealed, seedUid: null }, 'https://permapress.xyz'), null)
}
const failed = runRowState({ status: 'failed', error: 'Could not fetch this file.' }, true)
assert.equal(failed.label, 'Failed')
assert.equal(failed.detail, 'Could not fetch this file.')
assert.equal(failed.canRetry, true)
const heldPaused = runRowState({ status: 'held', error: 'Missing html: this item has no link.' }, false)
assert.equal(heldPaused.canRetry, false)
assert.equal(heldPaused.retryFact, 'Turn on to try again.')
assert.equal(runRowState({ status: 'Tested', error: null }, true).detail, 'Not published.')
// Held for a name nobody assigned: Assign, not Try again, on or off (0184).
const heldAuthor = runRowState(
  { status: 'held', error: 'Priya Shah isn’t on the authors list.', heldAuthor: 'Priya Shah' },
  true,
)
assert.equal(heldAuthor.heldAuthor, 'Priya Shah')
assert.equal(heldAuthor.canRetry, false)
assert.equal(heldAuthor.retryFact, null)
assert.equal(
  runRowState({ status: 'held', error: null, heldAuthor: 'Priya Shah' }, false).retryFact,
  'Turn on to publish it.',
)
// Assigning releases nothing: the row offers Try again and says the name is assigned (0248).
{
  const assigned = runRowState(
    { status: 'held', error: 'Priya Shah isn’t on the authors list.', heldAuthor: 'Priya Shah' },
    true,
    { isAssigned: (name) => name === 'Priya Shah' },
  )
  assert.equal(assigned.heldAuthor, null)
  assert.equal(assigned.canRetry, true)
  assert.equal(assigned.detail, 'Priya Shah is assigned now.')
  const offHold = runRowState(
    { status: 'held', error: 'Priya Shah isn’t on the authors list.', heldAuthor: 'Priya Shah' },
    true,
    { holding: false },
  )
  assert.equal(offHold.canRetry, true)
  assert.equal(offHold.heldAuthor, null)
}

// On while Premium isn't active (past_due) is skipped, not waiting, and says no check time (0222).
assert.equal(
  runsEmptyCopy({
    pipelineEnabled: true,
    hasPublication: true,
    hasPublicationUid: true,
    canWrite: false,
  }),
  'No runs yet.',
)
assert.ok(!/every|last checked/.test(NOT_CHECKED_FACT))

// Premium ending turns a feed off and the page says why until Turn on (0222).
const endedAt = '2026-10-24T09:12:00Z'
const endedDate = new Date(endedAt).toLocaleDateString()
assert.equal(isPremiumEnded({ offReason: 'premium_ended' }), true)
assert.equal(isPremiumEnded({ offReason: null }), false)
assert.equal(isPremiumEnded({}), false)
assert.equal(
  premiumEndedFact(endedAt),
  `Off · turned off on ${endedDate}: Premium ended. Items that arrive while off are not published.`,
)
assert.equal(
  premiumEndedFact(null),
  'Off: Premium ended. Items that arrive while off are not published.',
)
assert.equal(PREMIUM_ENDED_LIST_FACT, 'Off · Premium ended')
const endedPipeline = { offReason: 'premium_ended' as const, turnedOffAt: endedAt }
assert.equal(offStatusLine({ pipeline: endedPipeline, statusNote: null }), premiumEndedFact(endedAt))
// A Save keeps the reason; its plain note would contradict Off.
assert.equal(
  offStatusLine({ pipeline: endedPipeline, statusNote: 'Saved · paused.' }),
  premiumEndedFact(endedAt),
)
assert.equal(
  offStatusLine({ pipeline: endedPipeline, statusNote: 'The Ledger published · Saved · paused.' }),
  `${premiumEndedFact(endedAt)} The Ledger published.`,
)
assert.equal(offStatusLine({ pipeline: { offReason: null }, statusNote: null }), 'Saved · paused.')
assert.equal(offStatusLine({ pipeline: null, statusNote: PAUSED_FACT }), PAUSED_FACT)
// Older servers send no reason: the line is unchanged.
assert.equal(offStatusLine({ pipeline: {}, statusNote: null }), 'Saved · paused.')

// A feed turned off when PermaPress stopped using the owner's key says only that (0313).
assert.equal(isKeyExposed({ offReason: 'key_exposed' }), true)
assert.equal(isKeyExposed({ offReason: 'premium_ended' }), false)
assert.equal(KEY_EXPOSED_FACT, 'Off: PermaPress stopped using your old key.')
const exposedPipeline = { offReason: 'key_exposed' as const, turnedOffAt: endedAt }
assert.equal(offStatusLine({ pipeline: exposedPipeline, statusNote: null }), KEY_EXPOSED_FACT)
assert.equal(offStatusLine({ pipeline: exposedPipeline, statusNote: 'Saved · paused.' }), KEY_EXPOSED_FACT)

// Every create and update names the publication (0222); a blank name keeps the stored one.
const mappingDocument = { version: 1, mappings: [] } as never
assert.deepEqual(
  feedPipelineWriteBody({
    feedUrl: 'https://example.com/feed',
    mappingDocument,
    publicationName: '  The Ledger ',
    enabled: false,
  }),
  { feedUrl: 'https://example.com/feed', mappingDocument, publicationName: 'The Ledger', enabled: false },
)
assert.equal(
  'publicationName' in
    feedPipelineWriteBody({ feedUrl: 'x', mappingDocument, publicationName: '  ', enabled: true }),
  false,
)
assert.equal(
  'publicationName' in
    feedPipelineWriteBody<{ feedUrl: string; mappingDocument: never; enabled: boolean; publicationName?: string }>(
      { feedUrl: 'x', mappingDocument, enabled: true },
    ),
  false,
)

// Support's changes are named on the owner's page (0219); never-changed says nothing.
assert.equal(supportChangedFact(null), null)
assert.equal(supportChangedFact(undefined), null)
assert.match(supportChangedFact('2026-10-24T09:30:00Z') ?? '', /^Changed by PermaPress support · \S/)

// A failed wallet revoke stops Disconnect and says the key is still there.
assert.equal(
  disconnectFailedFact('User rejected the request'),
  'Couldn’t remove PermaPress’s key from your account: User rejected the request. Publish automation is still connected.',
)
// The author lines in formatPublishFailureMessage already end in a full stop.
assert.equal(
  disconnectFailedFact('Reconnect with the same sign-in method and try again.'),
  'Couldn’t remove PermaPress’s key from your account: Reconnect with the same sign-in method and try again. Publish automation is still connected.',
)

// The rule's identity is written as its uid, and the result says so for the page (G18-09).
{
  const result = await runFeedMapFirstPublish({
    intent: 'save',
    records: [publicationDraft, identityDraft],
    mappings: authorsMapped,
    publicationNamed: true,
    unassignedAuthor: { mode: 'as_identity', ref: 'id_local', name: 'Mira Chen' },
    publishOne: async (record) => ({ seedUid: `${record.kind}_uid` }),
    upsertPipeline: async (input) => ({ id: 3, rule: input.unassignedAuthor }),
  })
  assert.deepEqual(result.unassignedAuthor, {
    mode: 'as_identity',
    ref: 'identity_uid',
    name: 'Mira Chen',
  })
  assert.deepEqual(result.saved.rule, result.unassignedAuthor)
}

// One status line wherever it prints (G18-08): the held count comes with the on line.
{
  const on = {
    enabled: true,
    connectedAt: null,
    lastPolledAt: null,
    lastError: 'HTTP 500',
    heldAuthorCount: 2,
  } as FeedPipelineResponse
  const line = pipelineStatusLine({ pipeline: on, statusNote: null, needsPremium: false })
  assert.match(line, /^On\. Not checked yet\. /)
  assert.match(line, / 2 items are waiting for you to say who wrote them\. Couldn’t read the feed: HTTP 500$/)
  // A note replaces the error; without Premium an on feed isn't checked and has no error line.
  assert.equal(
    pipelineStatusLine({ pipeline: on, statusNote: 'Check now found no new items.', needsPremium: false }),
    `${pipelineOnFact(on)}${heldAuthorFact(2)} Check now found no new items.`,
  )
  assert.equal(
    pipelineStatusLine({ pipeline: on, statusNote: null, needsPremium: true }),
    `${NOT_CHECKED_FACT}${heldAuthorFact(2)}`,
  )
  const ended = { ...on, enabled: false, offReason: 'premium_ended', turnedOffAt: endedAt } as FeedPipelineResponse
  assert.equal(
    pipelineStatusLine({ pipeline: ended, statusNote: null, needsPremium: false }),
    premiumEndedFact(endedAt),
  )
  const exposed = { ...ended, offReason: 'key_exposed', lastError: 'Couldn’t sign.' } as FeedPipelineResponse
  assert.equal(pipelineStatusLine({ pipeline: exposed, statusNote: null, needsPremium: false }), KEY_EXPOSED_FACT)
  assert.equal(
    pipelineStatusLine({ pipeline: null, statusNote: PAUSED_FACT, needsPremium: false }),
    PAUSED_FACT,
  )
}

{
  // Delete (0158, 0263).
  assert.equal(
    deletedToast({ wasOn: true }),
    'Deleted. It no longer checks the feed. Posts it already published stay published.',
  )
  assert.equal(deletedToast({ wasOn: false }), 'Deleted. Posts it already published stay published.')
  assert.equal(
    deleteRefusedFact('Field Notes', 'A post is publishing. Try again when it finishes.'),
    'Couldn’t delete Field Notes: a post is publishing. Try again when it finishes. Nothing changed.',
  )
  assert.equal(
    deleteRefusedFact('Field Notes', 'A Re-publish is using this feed. Cancel it first.'),
    'Couldn’t delete Field Notes: a Re-publish is using this feed. Cancel it first. Nothing changed.',
  )
  assert.equal(
    deleteFailedFact('Field Notes', 'The API is down.'),
    'Couldn’t delete Field Notes: The API is down. Nothing changed.',
  )
  const now = Date.parse('2026-10-31T12:00:00Z')
  const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString()
  assert.equal(isRunInFlight({ status: 'publishing', createdAt: ago(1) }, now), true)
  assert.equal(isRunInFlight({ status: 'sealed', createdAt: ago(1) }, now), false)
  assert.equal(isRunInFlight({ status: 'held', createdAt: ago(1) }, now), false)
  assert.equal(isRunInFlight({ status: 'publishing', createdAt: ago(60) }, now), false)
  assert.equal(
    isRunInFlight({ status: 'publishing', createdAt: ago(60), queuedAt: ago(60), publishingAt: ago(1) }, now),
    true,
  )
}

// 0246: the confirm says what a stand-in is before it is public, and tags its row.
{
  const records = listUnsealedRecords({
    identities: [
      { displayName: 'Jane Doe', seedLocalId: 'local-jane', keptFor: 'local-title' },
      { displayName: 'Keith', seedLocalId: 'local-owner' },
    ],
  })
  assert.deepEqual(records.map((record) => record.standIn), [true, undefined])
  assert.match(standInSentence(records, 'Saltline Press') ?? '', /Saltline Press keeps for Jane Doe/)
  assert.equal(standInSentence(records.slice(1), 'Saltline Press'), null)
  const copy = confirmCopy({ records, intent: 'save', publicationName: 'Saltline Press' })
  assert.ok(copy.body.some((line) => line.startsWith('A kept byline: an identity Saltline Press keeps')))
}

// 0251: the choice round-trips, and a run it holds needs Assign. A Re-publish makes no stand-in.
{
  const choice = parseUnassignedAuthor({ unassignedAuthor: 'as_stand_in' })
  assert.equal(choice.mode, 'as_stand_in')
  assert.deepEqual(unassignedAuthorBody(choice), { unassignedAuthor: 'as_stand_in' })
  assert.match(unassignedAuthorFact(choice, 'Saltline Press'), /^Saltline Press publishes a public identity for each new name/)
  assert.deepEqual([undefined, 'hold', 'as_stand_in', 'name_only', 'as_identity'].map((m) => holdsForAssign(m as never)), [
    true,
    true,
    true,
    false,
    false,
  ])
  // Try again makes the stand-in, except for a name that looks like someone's.
  const past = 'Jane Doe is the sixth new name today.'
  const alike = 'J. Okafor looks like Jide Okafor. Say who wrote it.'
  assert.equal(holdsForAssign('as_stand_in', { standIns: true, error: past }), false)
  assert.equal(holdsForAssign('as_stand_in', { standIns: true, error: alike }), true)
  assert.equal(holdsForAssign('hold', { standIns: true, error: past }), true)
  assert.deepEqual(republishDefault(choice), { mode: 'hold' })
  assert.deepEqual(republishDefault({ mode: 'name_only' }), { mode: 'name_only' })
}

console.log('feed-map-first-publish: ok')
