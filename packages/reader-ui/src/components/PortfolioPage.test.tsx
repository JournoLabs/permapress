// 0317: History at the right of the mark row opens the record; the dateline does too unless dates are None.
import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { PortfolioHeader, type PortfolioRecordDates } from './PortfolioPage'

const portfolio = { seedUid: '0x' + 'f'.repeat(64), data: { name: 'Mara Okafor' } }
const record = (dates: PortfolioRecordDates['dates']): PortfolioRecordDates => ({
  publishedAt: 1791574689,
  updatedAt: 1791590000,
  dates,
})
const opens = (html: string) => html.match(/popoverTarget="record-panel"|popovertarget="record-panel"/gi)?.length ?? 0

test('with dates None: History opens the record, and no line is printed under the description', () => {
  const html = renderToStaticMarkup(<PortfolioHeader portfolio={portfolio} record={record('none')} />)
  expect(html).toContain('>History</span>')
  expect(opens(html)).toBe(1)
  expect(html).not.toContain('The record')
  expect(html).not.toContain('Published ')
})

test('with dates Both: History and the dateline both open the record', () => {
  const html = renderToStaticMarkup(<PortfolioHeader portfolio={portfolio} record={record('both')} />)
  expect(opens(html)).toBe(2)
  expect(html).toContain('Updated ')
})

test('Preview (specimen) and manage (no record) draw no History', () => {
  for (const html of [
    renderToStaticMarkup(<PortfolioHeader portfolio={portfolio} record={record('both')} specimen />),
    renderToStaticMarkup(<PortfolioHeader portfolio={portfolio} actions={<button type="button">Edit</button>} />),
  ]) {
    expect(html).not.toContain('History')
    expect(opens(html)).toBe(0)
  }
})
