// 0165, 0167: every duration in tokens.css is a --motion-* token, so reduced motion, which zeroes
// the tokens, reaches it. A duration written by hand keeps moving.
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../styles/tokens.css', import.meta.url), 'utf8')

/** Lines with a duration that isn't a --motion-* declaration in a `:root` block, or `0ms`. */
function rawDurations(source: string): string[] {
  const blank = (text: string) => text.replace(/[^\n]/g, ' ')
  const rest = source
    .replace(/\/\*[\s\S]*?\*\//g, blank)
    .replace(/:root\s*\{[^}]*\}/g, (block) => block.replace(/--motion-[\w-]+:[^;]*;/g, blank))
  return rest.split('\n').flatMap((line, i) => {
    const raw = [...line.matchAll(/(?<![\w.#-])(?:\d+\.?\d*|\.\d+)m?s\b/g)].filter(([d]) => d !== '0ms')
    return raw.length ? [`${i + 1}: ${line.trim()}`] : []
  })
}

test('the check sees a raw duration, and only that', () => {
  expect(rawDurations('.a { transition: opacity 500ms; }')).toHaveLength(1)
  expect(rawDurations('.a { transition: opacity .5s; }')).toHaveLength(1)
  expect(rawDurations('.a { --motion-x: 500ms; }')).toHaveLength(1)
  expect(rawDurations(':root { --motion-x: 500ms; }\n/* 700ms */ .a { animation-delay: var(--d, 0ms); }')).toEqual([])
})

test('tokens.css has no raw duration outside the :root motion tokens', () => {
  expect(rawDurations(css)).toEqual([])
})
