import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { sweepCache } from './cache-sweep.mjs'

const HOUR = 60 * 60 * 1000

let dir: string
beforeEach(() => (dir = mkdtempSync(join(tmpdir(), 'cache-sweep-'))))
afterEach(() => rmSync(dir, { recursive: true, force: true }))

/** A file in the cache, last written `ago` milliseconds back. */
function file(name: string, ago: number): string {
  const path = join(dir, name)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, '{}')
  const then = new Date(Date.now() - ago)
  utimesSync(path, then, then)
  return path
}

describe('sweepCache', () => {
  test('deletes the files older than the limit and counts them', async () => {
    const old = file('items/a.json', 2 * HOUR)
    const fresh = file('items/b.json', HOUR / 12)
    const list = file('collections/post.json', 2 * HOUR)
    expect(await sweepCache(dir, HOUR)).toBe(2)
    expect([old, fresh, list].map((path) => existsSync(path))).toEqual([false, true, false])
  })

  test('keeps what is not a record file', async () => {
    const kept = [file('items/notes.txt', 2 * HOUR), file('other/c.json', 2 * HOUR), file('d.json', 2 * HOUR)]
    expect(await sweepCache(dir, HOUR)).toBe(0)
    expect(kept.every((path) => existsSync(path))).toBe(true)
  })

  test('deletes nothing when there is no folder', async () => {
    expect(await sweepCache(join(dir, 'missing'), HOUR)).toBe(0)
  })

  test('passes over a file that is gone by the time it is looked at', async () => {
    const old = file('items/a.json', 2 * HOUR)
    // Listed, and not there to read: what a file deleted during a sweep looks like.
    symlinkSync(join(dir, 'nowhere'), join(dir, 'items', '0.json'))
    expect(await sweepCache(dir, HOUR)).toBe(1)
    expect(existsSync(old)).toBe(false)
  })
})
