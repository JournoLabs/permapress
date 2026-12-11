import { describe, expect, test } from 'bun:test'
import { listedFeedMapDrafts, type FeedMapDraft } from './feedMapDraft'

const draft = (over: Partial<FeedMapDraft>): FeedMapDraft =>
  ({ draftId: 'd1', ...over })

describe('listedFeedMapDrafts (G17-04)', () => {
  const withWork = draft({ draftId: 'a', feedUrl: 'https://example.com/feed' })
  const saved = draft({ draftId: 'b', feedUrl: 'https://example.com/b', pipelineId: 7 })
  const empty = draft({ draftId: 'c' })

  test('a failed pipelines read (no pipelines) still lists every draft with work', () => {
    expect(listedFeedMapDrafts([withWork, saved, empty], []).map((d) => d.draftId)).toEqual([
      'a',
      'b',
    ])
  })

  test('before the read settles, drafts are listed too', () => {
    expect(listedFeedMapDrafts([withWork], null).map((d) => d.draftId)).toEqual(['a'])
  })

  test('a draft a listed pipeline saved is left out', () => {
    expect(listedFeedMapDrafts([withWork, saved], [{ id: 7 }]).map((d) => d.draftId)).toEqual([
      'a',
    ])
  })
})
