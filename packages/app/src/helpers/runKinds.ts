import type { RunStatus } from 'durable-runs'

/** What a kind of run depends on (0262). One place, so screens can't disagree. */
export type RunNeeds = 'tab' | 'server' | 'page'

export const RUN_KINDS: Record<string, { needs: RunNeeds }> = {
  'add-work': { needs: 'tab' },
  'feed-map-authors': { needs: 'tab' },
  'feed-map-close': { needs: 'tab' },
  'stand-in-claim': { needs: 'tab' },
  'support-request': { needs: 'tab' },
}

export const RUN_NEEDS_SENTENCE: Record<RunNeeds, string> = {
  tab: 'You can close this. It carries on, and the sidebar shows where it is. Keep this tab open until it finishes.',
  server: 'You can close this, or leave PermaPress. It carries on without you.',
  page: 'Stay on this page until it finishes.',
}

/** On the claim page (0348), which has no sidebar: the link is what brings the run back. */
export const CLAIM_PAGE_SENTENCE =
  'Keep this tab open until it finishes. If it closes, open the link again and it carries on.'

/**
 * A run doing something now, so it holds controls (0262). One waiting on the author or an account
 * holds nothing, which is how this differs from `isLive` in durable-runs: that counts waiting too.
 */
export const isRunWorking = (status: RunStatus) => status === 'pending' || status === 'running'
