import { describe, expect, test } from 'bun:test'
import type { FieldMapping, SourceNode } from '@seedprotocol/mapping'
import { composeFeedMapTestPlan, TEST_PLAN_SUMMARY } from './feedMapTestPlan'

const sources: SourceNode[] = [
  { id: 'rss-title', kind: 'rssField', label: 'title', value: 'The harbour that moved' },
]
const mappings: FieldMapping[] = [{ sourceId: 'rss-title', propertyName: 'title' }]

describe('composeFeedMapTestPlan with a held dry run (G07-11, 0232)', () => {
  test('says Would hold with the server’s sentence and lists nothing', () => {
    const plan = composeFeedMapTestPlan({
      sources,
      mappings,
      held: 'Missing html: this item has no content:encoded.',
    })
    expect(plan.held).toBe(true)
    expect(plan.summary).toBe('Would hold. Missing html: this item has no content:encoded.')
    expect(plan.attestations).toEqual([])
    expect(plan.arweave).toEqual([])
    expect(plan.heading).toBe('Publish preview')
  })

  test('an empty held sentence still says Would hold', () => {
    expect(composeFeedMapTestPlan({ sources, mappings, held: '' }).summary).toBe('Would hold.')
  })

  test('a When skip wins over a hold', () => {
    const plan = composeFeedMapTestPlan({
      sources,
      mappings,
      held: 'Missing html.',
      publishWhen: { join: 'all', conditions: [{ field: 'rss-title', op: 'is', value: 'Other' }] },
    })
    expect(plan.summary).toBe('Would skip.')
  })

  test('no held sentence keeps the would-write plan', () => {
    const plan = composeFeedMapTestPlan({ sources, mappings, held: null })
    expect(plan.held).toBeUndefined()
    expect(plan.summary).toBe(TEST_PLAN_SUMMARY)
  })
})
