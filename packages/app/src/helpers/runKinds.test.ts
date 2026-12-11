import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { RUN_KINDS, RUN_NEEDS_SENTENCE } from './runKinds'
import { createAddWorkRun } from '~/services/addPortfolioWork/addPortfolioWorkRun'
import { createFeedMapAuthorsRun } from '~/services/feedMapClose/feedMapAuthorsRun'
import { createFeedMapCloseRun } from '~/services/feedMapClose/feedMapCloseRun'
import { createSupportRequestRun } from '~/services/supportRequest/supportRequestRun'

describe('run kinds (0262)', () => {
  test('each kind says what it needs, in words', () => {
    const kinds = [
      createAddWorkRun({} as never).kind,
      createFeedMapCloseRun({} as never).kind,
      createFeedMapAuthorsRun({} as never).kind,
      createSupportRequestRun({} as never).kind,
    ]
    for (const kind of kinds) expect(RUN_NEEDS_SENTENCE[RUN_KINDS[kind]?.needs as string as 'tab']).toBeTruthy()
  })

  test('no screen writes its own run sentence: they come from here', () => {
    const src = join(import.meta.dir, '..')
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name)
        if (entry.isDirectory()) return files(path)
        return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : []
      })
    // The card shortens the tab sentence on purpose (0262).
    const own = new Set(['helpers/runKinds.ts', 'helpers/runningCard.ts'])
    const found = files(src)
      .map((path) => relative(src, path))
      .filter((path) => !own.has(path))
      .filter((path) => /keep this tab open|stay on this page/i.test(readFileSync(join(src, path), 'utf8')))
    expect(found).toEqual([])
  })
})
