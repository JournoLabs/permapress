import { parseFragment, type DefaultTreeAdapterMap } from 'parse5'

type Node = DefaultTreeAdapterMap['node']
type Element = DefaultTreeAdapterMap['element']

export type DiffSegment = { text: string; changed: boolean }

export type DiffRow =
  | { kind: 'same'; text: string }
  | { kind: 'del' | 'add'; label?: string; segments: DiffSegment[] }

export type PostDiff = { rows: DiffRow[]; added: number; removed: number }

const BLOCKS = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'blockquote', 'pre', 'figcaption'])

/** Past this many word pairs a paragraph reads as replaced whole, rather than held in memory. */
const WORD_MATRIX_CAP = 4_000_000

const isElement = (node: Node): node is Element => 'tagName' in node

function textOf(node: Node, withLinks = false): string {
  if (node.nodeName === '#text') return (node as DefaultTreeAdapterMap['textNode']).value
  if (isElement(node) && node.tagName === 'img') return imageText(node)
  if (!('childNodes' in node)) return ''
  const text = node.childNodes.map((child) => textOf(child, withLinks)).join('')
  const href = withLinks && isElement(node) && node.tagName === 'a' && node.attrs.find((a) => a.name === 'href')?.value
  return href ? `${text} (link: ${href})` : text
}

function imageText(img: Element): string {
  const alt = img.attrs.find((a) => a.name === 'alt')?.value.trim()
  return alt ? `[Image: ${alt}]` : '[Image]'
}

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim()

/** A block's words, and the same words naming where each link goes, so a new target is a change. */
type Block = { text: string; linked: string }

function collectBlocks(node: Node, out: Block[]): void {
  if (isElement(node) && BLOCKS.has(node.tagName)) {
    const text = tidy(textOf(node))
    if (text) out.push({ text, linked: tidy(textOf(node, true)) })
    return
  }
  if (isElement(node) && node.tagName === 'img') {
    const text = imageText(node)
    out.push({ text, linked: text })
    return
  }
  if ('childNodes' in node) for (const child of node.childNodes) collectBlocks(child, out)
}

/** The sanitized body as blocks, in reading order. */
export function bodyBlocks(html: string): Block[] {
  const out: Block[] = []
  collectBlocks(parseFragment(html), out)
  return out
}

/** Longest common subsequence as a list of steps. Pairs past `cap` are treated as all different. */
function lcsSteps(a: readonly string[], b: readonly string[], cap = Infinity) {
  const steps: { kind: 'same' | 'del' | 'add'; value: string }[] = []
  if (a.length * b.length > cap) {
    return [
      ...a.map((value) => ({ kind: 'del' as const, value })),
      ...b.map((value) => ({ kind: 'add' as const, value })),
    ]
  }
  const width = b.length + 1
  const table = new Uint32Array((a.length + 1) * width)
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i * width + j] =
        a[i] === b[j]
          ? table[(i + 1) * width + j + 1]! + 1
          : Math.max(table[(i + 1) * width + j]!, table[i * width + j + 1]!)
    }
  }
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      steps.push({ kind: 'same', value: a[i]! })
      i++
      j++
    } else if (j >= b.length || (i < a.length && table[(i + 1) * width + j]! >= table[i * width + j + 1]!)) {
      steps.push({ kind: 'del', value: a[i++]! })
    } else {
      steps.push({ kind: 'add', value: b[j++]! })
    }
  }
  return steps
}

const words = (text: string) => text.split(/(\s+)/).filter(Boolean)
const isWord = (token: string) => /\S/.test(token)

function pushSegment(segments: DiffSegment[], text: string, changed: boolean) {
  const last = segments[segments.length - 1]
  if (last && last.changed === changed) last.text += text
  else segments.push({ text, changed })
}

/** One paragraph before and after, marked word by word. */
function wordDiff(before: string, after: string) {
  const del: DiffSegment[] = []
  const add: DiffSegment[] = []
  let removed = 0
  let added = 0
  for (const step of lcsSteps(words(before), words(after), WORD_MATRIX_CAP)) {
    if (step.kind !== 'add') pushSegment(del, step.value, step.kind === 'del')
    if (step.kind !== 'del') pushSegment(add, step.value, step.kind === 'add')
    if (isWord(step.value) && step.kind === 'del') removed++
    if (isWord(step.value) && step.kind === 'add') added++
  }
  return { del, add, removed, added }
}

function pairRows(before: string | null, after: string | null, label?: string): PostDiff {
  const withLabel = label ? { label } : {}
  if (before !== null && after !== null) {
    const { del, add, removed, added } = wordDiff(before, after)
    return {
      rows: [
        { kind: 'del', ...withLabel, segments: del },
        { kind: 'add', ...withLabel, segments: add },
      ],
      added,
      removed,
    }
  }
  const text = (before ?? after)!
  const count = words(text).filter(isWord).length
  return before !== null
    ? { rows: [{ kind: 'del', ...withLabel, segments: [{ text, changed: true }] }], added: 0, removed: count }
    : { rows: [{ kind: 'add', ...withLabel, segments: [{ text, changed: true }] }], added: count, removed: 0 }
}

/**
 * Compare two versions by text (0254). Paragraphs are aligned first; a removed and an added
 * paragraph side by side are one changed paragraph, compared word by word.
 */
export function diffPost(
  before: { title: string; summary: string; body: string },
  after: { title: string; summary: string; body: string },
): PostDiff {
  const diff: PostDiff = { rows: [], added: 0, removed: 0 }
  const take = (part: PostDiff) => {
    diff.rows.push(...part.rows)
    diff.added += part.added
    diff.removed += part.removed
  }
  if (before.title !== after.title) take(pairRows(before.title, after.title, 'Title'))
  if (before.summary !== after.summary) {
    take(pairRows(before.summary || null, after.summary || null, 'Summary'))
  }

  const beforeBlocks = bodyBlocks(before.body)
  const plain = new Map(beforeBlocks.map((b) => [b.linked, b.text]))
  const steps = lcsSteps(
    beforeBlocks.map((b) => b.linked),
    bodyBlocks(after.body).map((b) => b.linked),
  )
  for (let i = 0; i < steps.length; ) {
    if (steps[i]!.kind === 'same') {
      const { value } = steps[i++]!
      diff.rows.push({ kind: 'same', text: plain.get(value) ?? value })
      continue
    }
    const removed: string[] = []
    const added: string[] = []
    while (i < steps.length && steps[i]!.kind !== 'same') {
      const step = steps[i++]!
      ;(step.kind === 'del' ? removed : added).push(step.value)
    }
    const pairs = Math.max(removed.length, added.length)
    for (let p = 0; p < pairs; p++) take(pairRows(removed[p] ?? null, added[p] ?? null))
  }
  return diff
}
