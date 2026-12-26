// The manage page links a post's original address only when it is http(s), in the form the public
// page uses.
import { expect, test } from 'bun:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import PostSource from './PostSource'

const render = (importUrl: unknown) => renderToStaticMarkup(createElement(PostSource, { importUrl }))

test('links the normalised address', () => {
  expect(render(' https://Example.com ')).toContain('href="https://example.com/"')
})

test('shows an address that is not http(s) without linking it', () => {
  const html = render('javascript:alert(1)')
  expect(html).toContain('javascript:alert(1)')
  expect(html).not.toContain('href')
})

test('is absent without an address', () => {
  expect(render(undefined)).toBe('')
  expect(render('  ')).toBe('')
})
