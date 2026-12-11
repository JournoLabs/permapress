/**
 * `styles/tokens.css`'s colours, for what cannot read a CSS variable: the share card's PNG,
 * Thirdweb's theme, SVG presentation attributes. `scripts/test-public-site-lib.ts` keeps the two
 * equal, and `PUB_COLORS` and `NO_SEED_ACCENT` equal to theirs.
 */
export const TOKEN_HEX = {
  paper: '#ffffff',
  wash: '#f7f9f9',
  rule: '#eff3f4',
  field: '#c5cdd3',
  ink: '#0f1419',
  'ink-2': '#536471',
  'ink-3': '#6a7783',
  line: '#7f8d9a',
  seal: '#0f6fde',
  'seal-soft': '#e9f1fd',
  press: '#c026d3',
  'press-2': '#a21caf',
  'press-soft': '#f9e9fb',
  danger: '#b3261e',
  'danger-soft': '#fbedeb',
  ok: '#2e7d32',
  fail: '#c5221f',
  'pub-1': '#0d7e57',
  'pub-2': '#c81e5a',
  'pub-3': '#5a45d6',
  'pub-4': '#a8620e',
  'pub-5': '#3f5414',
  'pub-6': '#4e4b45',
} as const
