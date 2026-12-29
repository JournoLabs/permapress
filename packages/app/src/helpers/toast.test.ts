// G08-04: toasts go through helpers/toast.ts, which keeps 0159's timings and shows one at a time.
// A direct sonner call auto-closes a failure and lets queued toasts come back after it.
import { expect, mock, test } from 'bun:test'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const SRC = join(import.meta.dir, '..')
// The Toaster itself, and the helpers.
const ALLOWED = new Set(['components/Shell/AppToaster.tsx', 'helpers/toast.ts'])

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sources(path)
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : []
  })
}

test('only the Toaster and helpers/toast.ts import sonner', () => {
  const importers = sources(SRC)
    .filter((path) => /from ['"]sonner['"]/.test(readFileSync(path, 'utf8')))
    .map((path) => relative(SRC, path))
    .filter((path) => !ALLOWED.has(path))
  expect(importers).toEqual([])
})

type Options = {
  duration?: number
  onAutoClose?: () => void
  onDismiss?: () => void
  action?: { onClick: () => void }
}
const shown: Array<{ text: string; duration?: number }> = []
let lastOptions: Options = {}
const sonner = Object.assign((text: string, options?: Options) => {
  shown.push({ text, duration: options?.duration })
  lastOptions = options ?? {}
  return shown.length
}, { dismiss: () => {} })
mock.module('sonner', () => ({ toast: sonner }))

test('attempt returns the result, or shows the failure and returns undefined (G13-06)', async () => {
  const { attempt } = await import('./toast')
  expect(await attempt('Move', 'Couldn’t move that.', async () => 7)).toBe(7)
  expect(shown).toEqual([])
  const warn = console.warn
  console.warn = () => {}
  try {
    expect(await attempt('Move', 'Couldn’t move that.', async () => Promise.reject(new Error('no')))).toBeUndefined()
  } finally {
    console.warn = warn
  }
  expect(shown).toEqual([{ text: 'Couldn’t move that.', duration: Infinity }])
})

// 0159: the window closes when sonner's timer does, so a hovered toast can't commit underneath.
function openWindow(delayedCommitToast: typeof import('./toast').delayedCommitToast) {
  const calls = { commits: 0, undone: 0 }
  delayedCommitToast({
    text: 'Deleting…',
    commit: async () => {
      calls.commits += 1
    },
    undone: () => {
      calls.undone += 1
    },
  })
  return { calls, options: lastOptions }
}

test('a delayed commit commits once, when its toast closes', async () => {
  const { delayedCommitToast, delayedCommitOpen } = await import('./toast')
  const { calls, options } = openWindow(delayedCommitToast)
  expect(delayedCommitOpen()).toBe(true)
  expect(calls.commits).toBe(0)
  options.onAutoClose?.()
  options.onDismiss?.()
  expect(calls.commits).toBe(1)
  expect(delayedCommitOpen()).toBe(false)
})

test('dismissing the toast commits', async () => {
  const { delayedCommitToast } = await import('./toast')
  const { calls, options } = openWindow(delayedCommitToast)
  options.onDismiss?.()
  expect(calls.commits).toBe(1)
})

test('Undo sends nothing, whatever closes the toast after it', async () => {
  const { delayedCommitToast, delayedCommitOpen } = await import('./toast')
  const { calls, options } = openWindow(delayedCommitToast)
  options.action?.onClick()
  options.onDismiss?.()
  expect(calls).toEqual({ commits: 0, undone: 1 })
  expect(delayedCommitOpen()).toBe(false)
})

test('a second window commits the first, and stays open', async () => {
  const { delayedCommitToast, delayedCommitOpen } = await import('./toast')
  const first = openWindow(delayedCommitToast)
  const second = openWindow(delayedCommitToast)
  expect(first.calls.commits).toBe(1)
  expect(second.calls.commits).toBe(0)
  expect(delayedCommitOpen()).toBe(true)
  second.options.action?.onClick()
})

test('any other toast commits an open window', async () => {
  const { delayedCommitToast, outcomeToast } = await import('./toast')
  const { calls } = openWindow(delayedCommitToast)
  outcomeToast('Link copied.')
  expect(calls.commits).toBe(1)
})

// PP-0190: Add work can finish reading a link while another act's Undo is on screen.
test('a notice waits for an open Undo, then shows', async () => {
  const { noticeToast, undoAfterToast } = await import('./toast')
  let kept = 0
  undoAfterToast({ text: 'Removed.', undo: async () => {}, undoFailed: 'No.', kept: () => (kept += 1) })
  const undo = lastOptions
  noticeToast('Photos now shows as List.')
  expect(shown.at(-1)?.text).toBe('Removed.')
  undo.onAutoClose?.()
  expect(kept).toBe(1)
  await new Promise((r) => setTimeout(r, 600))
  expect(shown.at(-1)?.text).toBe('Photos now shows as List.')
})
