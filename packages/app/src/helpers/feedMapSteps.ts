import { UNNAMED } from '@permapress/imprint'

/** A Setup step (0298), in 0139's order. */
export type FeedMapStepId = 'feed' | 'when' | 'shape' | 'authors' | 'publication' | 'publish'

export type FeedMapStep = {
  id: FeedMapStepId
  name: string
  /** One line under the name: what the step is set to now. */
  fact: string
  /** False until the step can work (0139): it is listed, not drawn as a button. */
  open: boolean
  /** Items waiting on the author at this step (0138: counts only for what waits on you). */
  waiting: number
}

export type FeedMapStepState = {
  feedUrl: string
  /** Items the loaded feed holds. */
  feedItemCount: number
  /** The sample's fields have loaded, so the map and When can work. */
  hasSources: boolean
  /** The feed has answered, or a saved pipeline exists (0139's Publication gate). */
  feedAnswered: boolean
  whenActive: boolean
  hasPublication: boolean
  publicationName: string
  mappingCount: number
  /** The map reads authors through a lookup, so the Authors step has a list. */
  hasAuthorsLookup: boolean
  authorNameCount: number
  unassignedNameCount: number
  heldAuthorItems: number
  pipelineSaved: boolean
  pipelineEnabled: boolean
  /** Whether the feed's site links back (0345), once that is known. */
  linked?: boolean | null
  /** What Run test last said, while it still holds. */
  testFact?: string | null
}

function hostOf(url: string): string {
  try {
    const { host, pathname } = new URL(url)
    return `${host}${pathname}`.replace(/\/$/, '')
  } catch {
    return url.trim()
  }
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

const linkFact = (linked: boolean | null | undefined) =>
  linked == null ? '' : linked ? ' · linked' : ' · not linked yet'

/** The steps down Setup's left, with their facts and gates (0298, 0139). */
export function feedMapSteps(s: FeedMapStepState): FeedMapStep[] {
  const steps: FeedMapStep[] = [
    {
      id: 'feed',
      name: 'Feed',
      fact: s.feedUrl.trim()
        ? `${hostOf(s.feedUrl)}${s.feedItemCount ? ` · ${plural(s.feedItemCount, 'item')}` : ''}${linkFact(s.linked)}`
        : 'Paste the feed’s address',
      open: true,
      waiting: 0,
    },
    {
      id: 'when',
      name: 'Which items',
      fact: s.whenActive ? 'Only some items' : 'Every item',
      open: s.hasSources,
      waiting: 0,
    },
    {
      id: 'shape',
      name: 'Shape the post',
      fact: s.mappingCount ? `${plural(s.mappingCount, 'field')} filled` : 'Choose what fills each part',
      open: s.hasSources && s.hasPublication,
      waiting: 0,
    },
    {
      id: 'authors',
      name: 'Authors',
      fact: s.unassignedNameCount
        ? `${s.unassignedNameCount} need${s.unassignedNameCount === 1 ? 's' : ''} an identity`
        : plural(s.authorNameCount, 'author'),
      open: s.hasSources && s.hasPublication && s.hasAuthorsLookup,
      waiting: s.heldAuthorItems,
    },
    {
      id: 'publication',
      name: 'Publication',
      fact: s.hasPublication ? s.publicationName || UNNAMED.Publication : 'Choose one',
      open: s.feedAnswered,
      waiting: 0,
    },
    {
      id: 'publish',
      name: 'Publish',
      fact: s.pipelineEnabled ? 'On' : (s.testFact ?? (s.pipelineSaved ? 'Saved · off' : 'Not saved')),
      open: s.hasSources && s.hasPublication,
      waiting: 0,
    },
  ]
  // A step that can't work yet says what to do first, in 0139's order.
  const firstNeed = (id: FeedMapStepId) =>
    id === 'publication' || !s.hasSources
      ? 'Add your feed first'
      : !s.hasPublication
        ? 'Choose a publication first'
        : 'Map an author field first'
  return steps.map((step) => (step.open ? step : { ...step, fact: firstNeed(step.id) }))
}

/** The step to open on: the first that waits on the author, else the furthest that can work. */
export function firstFeedMapStep(steps: FeedMapStep[]): FeedMapStepId {
  const waiting = steps.find((step) => step.open && step.waiting > 0)
  if (waiting) return waiting.id
  const shape = steps.find((step) => step.id === 'shape')
  if (shape?.open) return 'shape'
  return [...steps].reverse().find((step) => step.open)?.id ?? 'feed'
}

/**
 * The step that sets a part of the post (0298): the masthead is the publication's, the byline's
 * names are Authors', and every other part is a map row in Shape the post.
 */
export function stepForField(field: string): FeedMapStepId {
  if (field === '@publication') return 'publication'
  if (field === 'authors') return 'authors'
  return 'shape'
}
