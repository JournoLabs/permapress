/** What a kind of run depends on (0262). One place, so screens can't disagree. */
export type RunNeeds = 'tab' | 'server' | 'page'

export const RUN_KINDS: Record<string, { needs: RunNeeds }> = {
  'add-work': { needs: 'tab' },
  'feed-map-authors': { needs: 'tab' },
  'feed-map-close': { needs: 'tab' },
  'support-request': { needs: 'tab' },
}

export const RUN_NEEDS_SENTENCE: Record<RunNeeds, string> = {
  tab: 'You can close this. It carries on, and the sidebar shows where it is. Keep this tab open until it finishes.',
  server: 'You can close this, or leave PermaPress. It carries on without you.',
  page: 'Stay on this page until it finishes.',
}
