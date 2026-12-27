import { describe, expect, test } from 'bun:test'
import type { FieldMapping, SourceNode } from '@seedprotocol/mapping'
import { composeFeedMapTestPlan, TEST_PLAN_SUMMARY } from './feedMapTestPlan'

const sources: SourceNode[] = [
  { id: 'rss-title', kind: 'rssField', label: 'title', value: 'The harbour that moved' },
]
const mappings: FieldMapping[] = [{ sourceId: 'rss-title', propertyName: 'title' }]

describe('composeFeedMapTestPlan with the dry run’s answer (G07-11, 0232)', () => {
  test('says Would hold with the server’s sentence and lists nothing', () => {
    const plan = composeFeedMapTestPlan({
      sources,
      mappings,
      answer: { kind: 'hold', reason: 'Missing html: this item has no content:encoded.' },
    })
    expect(plan.held).toBe(true)
    expect(plan.summary).toBe('Would hold. Missing html: this item has no content:encoded.')
    expect(plan.attestations).toEqual([])
    expect(plan.arweave).toEqual([])
    expect(plan.heading).toBe('Publish preview')
  })

  test('an empty held sentence still says Would hold', () => {
    expect(composeFeedMapTestPlan({ sources, mappings, answer: { kind: 'hold', reason: '' } }).summary).toBe('Would hold.')
  })

  test('a When skip wins over a hold', () => {
    const plan = composeFeedMapTestPlan({
      sources,
      mappings,
      answer: { kind: 'hold', reason: 'Missing html.' },
      publishWhen: { join: 'all', conditions: [{ field: 'rss-title', op: 'is', value: 'Other' }] },
    })
    expect(plan.summary).toBe('Would skip.')
  })

  test('a publish answer keeps the would-write plan', () => {
    const plan = composeFeedMapTestPlan({ sources, mappings, answer: { kind: 'publish', reason: null } })
    expect(plan.held).toBeUndefined()
    expect(plan.summary).toBe(TEST_PLAN_SUMMARY)
  })

  test('a failure says Would fail and lists nothing', () => {
    const plan = composeFeedMapTestPlan({
      sources,
      mappings,
      answer: { kind: 'fail', reason: 'Could not extract this URL.' },
    })
    expect(plan.failed).toBe(true)
    expect(plan.summary).toBe('Would fail. Could not extract this URL.')
    expect(plan.attestations).toEqual([])
    expect(plan.arweave).toEqual([])
  })

  test('a failure stands when the browser’s own check would skip', () => {
    const plan = composeFeedMapTestPlan({
      sources,
      mappings,
      answer: { kind: 'fail', reason: 'The feed answered 503' },
      publishWhen: { join: 'all', conditions: [{ field: 'rss-title', op: 'is', value: 'Other' }] },
    })
    expect(plan.summary).toBe('Would fail. The feed answered 503')
  })

  test('the server’s skip stands when the browser’s own check passes', () => {
    const plan = composeFeedMapTestPlan({ sources, mappings, answer: { kind: 'skip', reason: null } })
    expect(plan.skipped).toBe(true)
    expect(plan.summary).toBe('Would skip.')
  })
})

describe('composeFeedMapTestPlan with new stand-ins (0251)', () => {
  test('lists each before the post', () => {
    const plan = composeFeedMapTestPlan({
      sources,
      mappings,
      answer: { kind: 'publish', reason: null },
      newStandIns: ['Jane Doe'],
    })
    expect(plan.attestations.map((row) => [row.kind, row.detail])).toEqual([
      ['Identity', 'Jane Doe'],
      ['Post', expect.any(String)],
      ['Version', expect.any(String)],
    ])
  })
})
