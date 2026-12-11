import { LeftNavItems } from '~/helpers/constants'
import { SETTINGS_TABS } from '~/pages/settingsTabs'

/** Static path segment to display label */
export const SEGMENT_LABELS: Record<string, string> = {
  edit: 'Edit',
  import: 'Import',
  trash: 'Trash',
  'auto-publish': 'Auto-publish',
  new: 'New',
  draft: 'Draft',
  files: 'Files',
  activity: 'Runs',
  settings: 'Settings',
  copies: 'Saved copies',
  ...Object.fromEntries(LeftNavItems.map((item) => [item.href, item.name])),
}

/**
 * Segments whose path has no page of its own (`/portfolios/:id/copies` redirects to the
 * portfolio): printed, not linked, so two crumbs never lead to the same page.
 */
export const UNLINKED_SEGMENTS = new Set(['copies'])

/** Route params whose values are fixed words, by param name: `/settings/:tab` prints the tab (0286). */
export const PARAM_VALUE_LABELS: Record<string, Record<string, string>> = {
  tab: Object.fromEntries(SETTINGS_TABS.map((tab) => [tab.id, tab.label])),
}

/** Root path label (index route shows Posts) */
export const ROOT_LABEL = 'Posts'

/** Dynamic param to model + label property fallback chain; with none set, the label is the shortened id */
export const PARAM_TO_MODEL: Record<
  string,
  { modelName: string; labelProperties: (keyof Record<string, unknown>)[] }
> = {
  identityId: {
    modelName: 'Identity',
    labelProperties: ['displayName', 'name'],
  },
  postId: {
    modelName: 'Post',
    labelProperties: ['title'],
  },
  publicationId: {
    modelName: 'Publication',
    labelProperties: ['name'],
  },
  portfolioId: {
    modelName: 'Portfolio',
    labelProperties: ['name'],
  },
  clipId: {
    modelName: 'PortfolioClip',
    labelProperties: ['title', 'url'],
  },
}
