import type { SourceNode } from '@seedprotocol/mapping'
import { sourceLabel } from '~/helpers/feedMapSources'

export const WHEN_OPS = [
  'is',
  'is-not',
  'contains',
  'not-contains',
  'empty',
  'not-empty',
] as const

export type WhenOp = (typeof WHEN_OPS)[number]

export type WhenCondition = {
  field: string
  op: WhenOp
  value?: string
}

export type PublishWhen = {
  join: 'all' | 'any'
  conditions: WhenCondition[]
}

export const WHEN_OP_LABELS: Record<WhenOp, string> = {
  is: 'is',
  'is-not': 'is not',
  contains: 'contains',
  'not-contains': 'does not contain',
  empty: 'is empty',
  'not-empty': 'is not empty',
}

const WHEN_OP_SET = new Set<string>(WHEN_OPS)

export function whenNeedsValue(op: WhenOp): boolean {
  return op !== 'empty' && op !== 'not-empty'
}

export function blankWhenCondition(field = ''): WhenCondition {
  return { field, op: 'is', value: '' }
}

export function emptyPublishWhen(): PublishWhen {
  return { join: 'all', conditions: [] }
}

export function isWhenActive(when: PublishWhen | null | undefined): boolean {
  return Boolean(when && when.conditions.length > 0)
}

function parseOp(raw: unknown): WhenOp | null {
  return typeof raw === 'string' && WHEN_OP_SET.has(raw) ? (raw as WhenOp) : null
}

export function parsePublishWhen(raw: unknown): PublishWhen {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return emptyPublishWhen()
  }
  const row = raw as Record<string, unknown>
  const join = row.join === 'any' ? 'any' : 'all'
  const conditions: WhenCondition[] = []
  if (Array.isArray(row.conditions)) {
    for (const item of row.conditions) {
      if (!item || typeof item !== 'object') continue
      const cond = item as Record<string, unknown>
      const field = typeof cond.field === 'string' ? cond.field.trim() : ''
      const op = parseOp(cond.op)
      if (!field || !op) continue
      const value = typeof cond.value === 'string' ? cond.value : ''
      conditions.push(whenNeedsValue(op) ? { field, op, value } : { field, op })
    }
  }
  return { join, conditions }
}

export function originWhenFields(sources: SourceNode[]): {
  id: string
  label: string
}[] {
  const seen = new Set<string>()
  const out: { id: string; label: string }[] = []
  for (const source of sources) {
    if (source.kind === 'resolved') continue
    if (!source.id || seen.has(source.id)) continue
    seen.add(source.id)
    const label =
      source.label?.trim() ||
      sourceLabel(source.id)
    out.push({ id: source.id, label })
  }
  return out
}

/** The choices for a condition's field: the sample's, and the condition's own when the sample lacks it. */
export function whenFieldChoices(field: string, sources: SourceNode[]): { id: string; label: string }[] {
  const fields = originWhenFields(sources)
  if (!field || fields.some((row) => row.id === field)) return fields
  return [...fields, { id: field, label: whenFieldLabel(field, sources) }]
}

export function whenFieldLabel(
  field: string,
  sources: SourceNode[] = [],
): string {
  const found = originWhenFields(sources).find((row) => row.id === field)
  if (found) return found.label
  return sourceLabel(field)
}

function normalizeFieldText(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) {
    return value
      .map((item) => normalizeFieldText(item))
      .filter(Boolean)
      .join(', ')
  }
  if (value && typeof value === 'object') {
    const row = value as Record<string, unknown>
    for (const key of ['_', 'value', '#text', 'url', 'href']) {
      const inner = row[key]
      if (typeof inner === 'string' && inner.trim()) return inner
    }
  }
  return ''
}

export function itemFieldValue(
  item: Record<string, unknown> | SourceNode[],
  field: string,
): string {
  if (Array.isArray(item)) {
    const node = item.find((source) => source.id === field)
    return normalizeFieldText(node?.value ?? '')
  }
  const keys = [field]
  if (field.startsWith('rss-')) keys.push(field.slice(4))
  else keys.push(`rss-${field}`)
  for (const key of keys) {
    if (key in item) return normalizeFieldText(item[key])
  }
  return ''
}

export function conditionMatches(
  cond: WhenCondition,
  item: Record<string, unknown> | SourceNode[],
): boolean {
  const raw = itemFieldValue(item, cond.field)
  const value = cond.value ?? ''
  const a = raw.toLowerCase()
  const b = value.toLowerCase()
  if (cond.op === 'is') return a === b
  if (cond.op === 'is-not') return a !== b
  if (cond.op === 'contains') return a.includes(b)
  if (cond.op === 'not-contains') return !a.includes(b)
  if (cond.op === 'empty') return raw.trim() === ''
  return raw.trim() !== ''
}

export function itemMatchesWhen(
  when: PublishWhen | null | undefined,
  item: Record<string, unknown> | SourceNode[],
): boolean {
  if (!isWhenActive(when)) return true
  const hits = when!.conditions.map((cond) => conditionMatches(cond, item))
  return when!.join === 'any' ? hits.some(Boolean) : hits.every(Boolean)
}

/** One condition as it reads: *category is not Links*. */
export function whenConditionText(cond: WhenCondition, sources: SourceNode[] = []): string {
  const tail = whenNeedsValue(cond.op) ? ` ${cond.value ?? ''}` : ''
  return `${whenFieldLabel(cond.field, sources)} ${WHEN_OP_LABELS[cond.op]}${tail}`
}

export function whenSentence(
  when: PublishWhen | null | undefined,
  sources: SourceNode[] = [],
): string {
  if (!isWhenActive(when)) return 'All items.'
  const join = when!.join === 'all' ? ' and ' : ' or '
  return when!.conditions
    .map((cond) => whenConditionText(cond, sources))
    .join(join)
}

export function whenSampleFact(
  when: PublishWhen | null | undefined,
  item: Record<string, unknown> | SourceNode[],
): string {
  if (!isWhenActive(when)) return 'All items. Every sample would publish.'
  return itemMatchesWhen(when, item)
    ? 'This sample matches. It would publish.'
    : 'This sample does not match. It would be skipped.'
}
