import { describe, expect, test } from 'bun:test'
import { feedMapSteps, firstFeedMapStep, stepForField, type FeedMapStepState } from '~/helpers/feedMapSteps'

const fresh: FeedMapStepState = {
  feedUrl: '',
  feedItemCount: 0,
  hasSources: false,
  feedAnswered: false,
  whenActive: false,
  hasPublication: false,
  publicationName: '',
  mappingCount: 0,
  hasAuthorsLookup: false,
  authorNameCount: 0,
  unassignedNameCount: 0,
  heldAuthorItems: 0,
  pipelineSaved: false,
  pipelineEnabled: false,
}

const loaded: FeedMapStepState = {
  ...fresh,
  feedUrl: 'https://harbornotes.substack.com/feed',
  feedItemCount: 24,
  hasSources: true,
  feedAnswered: true,
  hasPublication: true,
  publicationName: 'Harbor Notes',
  mappingCount: 9,
  hasAuthorsLookup: true,
  authorNameCount: 7,
  unassignedNameCount: 3,
}

describe('feedMapSteps', () => {
  test('before the feed loads, only Feed can work (0139)', () => {
    const steps = feedMapSteps(fresh)
    expect(steps.map((s) => s.id)).toEqual(['feed', 'when', 'shape', 'authors', 'publication', 'publish'])
    expect(steps.filter((s) => s.open).map((s) => s.id)).toEqual(['feed'])
    expect(steps[0]!.fact).toBe('Paste the feed’s address')
  })

  test('a test speaks for the Publish step until the feed is on', () => {
    const publish = (over: Partial<FeedMapStepState>) =>
      feedMapSteps({ ...loaded, pipelineSaved: true, ...over }).find((s) => s.id === 'publish')!.fact
    expect(publish({})).toBe('Saved · off')
    expect(publish({ testFact: null })).toBe('Saved · off')
    expect(publish({ testFact: 'Testing…' })).toBe('Testing…')
    expect(publish({ testFact: '2 would publish', pipelineEnabled: true })).toBe('On')
  })

  test('a loaded feed with a publication opens every step and says what each is set to', () => {
    const steps = feedMapSteps(loaded)
    expect(steps.every((s) => s.open)).toBe(true)
    expect(steps[0]!.fact).toBe('harbornotes.substack.com/feed · 24 items')
    expect(steps.find((s) => s.id === 'authors')!.fact).toBe('3 need an identity')
    expect(steps.find((s) => s.id === 'publication')!.fact).toBe('Harbor Notes')
  })

  test('Feed says whether its site links back, once that is known (0345)', () => {
    const feed = (linked?: boolean | null) => feedMapSteps({ ...loaded, linked })[0]!.fact
    expect(feed(true)).toBe('harbornotes.substack.com/feed · 24 items · linked')
    expect(feed(false)).toBe('harbornotes.substack.com/feed · 24 items · not linked yet')
    expect(feed(null)).toBe(feed())
    expect(feedMapSteps({ ...fresh, linked: false })[0]!.fact).toBe('Paste the feed’s address')
  })

  test('Authors waits for an author field mapped through a lookup', () => {
    const steps = feedMapSteps({ ...loaded, hasAuthorsLookup: false })
    const authors = steps.find((s) => s.id === 'authors')!
    expect(authors.open).toBe(false)
    expect(authors.fact).toBe('Map an author field first')
  })
})

describe('firstFeedMapStep', () => {
  test('opens on a step holding items for the author', () => {
    expect(firstFeedMapStep(feedMapSteps({ ...loaded, heldAuthorItems: 2 }))).toBe('authors')
  })
  test('else on Shape once it works, else on the furthest open step', () => {
    expect(firstFeedMapStep(feedMapSteps(loaded))).toBe('shape')
    expect(firstFeedMapStep(feedMapSteps({ ...fresh, feedAnswered: true }))).toBe('publication')
    expect(firstFeedMapStep(feedMapSteps(fresh))).toBe('feed')
  })
})

describe('stepForField', () => {
  test('the masthead is Publication, the byline names are Authors, the rest are Shape the post', () => {
    expect(stepForField('@publication')).toBe('publication')
    expect(stepForField('authors')).toBe('authors')
    expect(stepForField('title')).toBe('shape')
    expect(stepForField('datePublished')).toBe('shape')
    expect(stepForField('html')).toBe('shape')
  })
})

describe('a step that can’t work yet', () => {
  test('says what to do first, in order', () => {
    const fact = (state: FeedMapStepState, id: string) => feedMapSteps(state).find((s) => s.id === id)!.fact
    expect(fact(fresh, 'shape')).toBe('Add your feed first')
    expect(fact(fresh, 'publication')).toBe('Add your feed first')
    const noPub = { ...loaded, hasPublication: false }
    expect(fact(noPub, 'shape')).toBe('Choose a publication first')
    expect(fact({ ...loaded, hasAuthorsLookup: false }, 'authors')).toBe('Map an author field first')
  })
})
