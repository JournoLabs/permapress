// P2-06: a caller's ground class wins over Mark's default ground. Posts draws an image-less post
// as <Mark kind="media" className="bg-wash text-ink-3" />; an inline pub-6 background used to
// beat the class, so the initial sat in ink-3 on a dark ground.
import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import Mark from './Mark'

const render = (el: React.ReactElement) => renderToStaticMarkup(el)

test('a bg class replaces the default ground, and nothing inline sets a background', () => {
  const html = render(<Mark kind="media" title="Post" className="bg-wash text-ink-3" />)
  expect(html).toContain('bg-wash')
  expect(html).toContain('text-ink-3')
  expect(html).not.toContain('bg-[var(--mark-ground)]')
  expect(html).not.toContain('text-white')
  expect(html).not.toMatch(/style="[^"]*background/)
})

test('without a class the ground is the accent, else pub-6', () => {
  expect(render(<Mark kind="pub" title="The Ledger" accent="#0d7e57" />)).toContain('--mark-ground:#0d7e57')
  expect(render(<Mark kind="pub" title="The Ledger" />)).toContain('--mark-ground:var(--pub-6)')
})

test('one size rule: the 40px default and an explicit 40 draw the same mark', () => {
  for (const kind of ['pub', 'post', 'identity', 'media'] as const) {
    expect(render(<Mark kind={kind} title="The Ledger" name="Ana Ruiz" />)).toBe(
      render(<Mark kind={kind} title="The Ledger" name="Ana Ruiz" size={40} />),
    )
  }
  const pub = render(<Mark kind="pub" title="The Ledger" />)
  expect(pub).toContain('width:40px')
  expect(pub).toContain('border-radius:10px')
  expect(pub).toContain('font-size:17px')
  expect(pub).toContain('>L<')
  expect(render(<Mark kind="identity" name="Ana Ruiz" />)).toContain('border-radius:9999px')
  expect(render(<Mark kind="media" title="x" size={64} />)).toContain('border-radius:16px')
})
