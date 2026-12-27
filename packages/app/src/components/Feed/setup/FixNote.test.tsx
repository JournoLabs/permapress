// The thread back to the test while its problem is being fixed.
import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { JSDOM } from 'jsdom'
import FixNote from './FixNote'

const draw = (change: string | null) =>
  new JSDOM(
    renderToStaticMarkup(<FixNote kind="hold" title="The ferry" line="Would hold. No identity." change={change} onBack={() => {}} />),
  ).window.document.body

test('names the item, says why, and goes back to the test', () => {
  const body = draw(null)
  expect(body.textContent).toContain('The ferry')
  expect(body.textContent).toContain('Would hold. No identity.')
  expect(body.querySelector('button')!.textContent).toBe('Back to the test')
  expect(body.querySelector('[aria-live="polite"]')!.textContent).toBe('')
})

test('a change is announced', () => {
  const change = 'Changed. Save, then run the test again to check it.'
  expect(draw(change).querySelector('[aria-live="polite"]')!.textContent).toBe(change)
})
