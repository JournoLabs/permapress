// G20-05, G16-16, G20-02: the app stays on Imprint tokens. No `dark:` utilities (0078), no raw
// Tailwind palette colours (principles 10, 11, 12), and one Tailwind instance, from index.css: a
// second `@import 'tailwindcss'` puts its theme and preflight after the app's and overrides them.
import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const SRC = import.meta.dir

function files(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== 'dev') files(path, out)
    } else if (/\.(tsx?|css)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
      out.push(path)
    }
  }
  return out
}

const sources = files(SRC).map((path) => ({ path: relative(SRC, path), text: readFileSync(path, 'utf8') }))

const matching = (pattern: RegExp) =>
  sources.flatMap(({ path, text }) =>
    text.split('\n').flatMap((line, i) => (pattern.test(line) ? [`${path}:${i + 1}`] : [])),
  )

test('no dark: utilities', () => {
  expect(matching(/(^|[\s'"`])dark:[a-z]/)).toEqual([])
})

test('no raw Tailwind palette colours', () => {
  const palette = /(^|[\s'"`:])(text|bg|border|ring|divide|outline|fill|stroke|decoration|from|to|via)-(gray|zinc|slate|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}/
  expect(matching(palette)).toEqual([])
})

test('only index.css imports Tailwind', () => {
  const importers = sources
    .filter(({ path, text }) => path.endsWith('.css') && /@import\s+['"]tailwindcss['"]/.test(text))
    .map(({ path }) => path)
  expect(importers).toEqual(['index.css'])
})

test('the bold ink verb is spelled once, as inkVerbClass', () => {
  const copies = matching(/font-bold text-ink underline decoration-line/).filter(
    (at) => !at.startsWith('components/ui/button.tsx:'),
  )
  expect(copies).toEqual([])
})

test('an unnamed record is named by UNNAMED from imprint, not spelled in the app (0315)', () => {
  expect(matching(/['"`](Untitled (post|publication|portfolio)|Unnamed identity|New Identity|Unnamed)['"`]/i)).toEqual([])
})
