import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import IdentityHeader from './IdentityHeader'
import PostArticle from './PostArticle'
import PublicationHeader from './PublicationHeader'

// A site that has no page for a person says `linked: false` beside them (0357). Left out, as in the
// app's Preview, the name links as before.
const uid = (c: string) => `0x${c.repeat(64)}`
const person = { seedUid: uid('c'), data: { displayName: 'Jane Doe' } }
const title = { seedUid: uid('b'), data: { name: 'Field Notes', slug: 'field-notes' } }
const PAGE = '/identities/jane-doe-cccccccc'

const byline = (linked?: boolean) =>
  renderToStaticMarkup(
    <PostArticle
      title="Tide tables"
      summary=""
      feature={null}
      body=""
      publishedDate="1 May 2026"
      read="1 min"
      authors={[linked === undefined ? person : { ...person, linked }]}
    />,
  )

const people = (linked?: boolean) =>
  renderToStaticMarkup(
    <PublicationHeader publication={title} people={[linked === undefined ? person : { ...person, linked }]} />,
  )

const hrefs = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]*)"/g)].map((m) => m[1])

describe('a byline', () => {
  test('links the author when nothing says otherwise', () => {
    expect(hrefs(byline())).toEqual([PAGE])
    expect(byline(true)).toBe(byline())
  })

  test('names one with no page here, without a link', () => {
    expect(hrefs(byline(false))).toEqual([])
    expect(byline(false)).toContain('Jane Doe')
  })
})

describe("a title's people", () => {
  test('are linked, mark and name, when nothing says otherwise', () => {
    expect(hrefs(people())).toEqual([PAGE, PAGE])
    expect(people(true)).toBe(people())
  })

  test('are named without a link when they have no page here', () => {
    const html = people(false)
    expect(hrefs(html)).toEqual([])
    // The mark keeps its tooltip, and the name is printed beside it.
    expect(html).toContain('title="Jane Doe"')
    expect(html).toContain('>Jane Doe</span>')
  })
})

test("an identity's kept-for title is words, with no link", () => {
  const html = renderToStaticMarkup(<IdentityHeader identity={person} keptBy={title} />)
  expect(html).toContain('kept by Field Notes, not claimed yet.')
  expect(hrefs(html).filter((href) => href?.includes('field-notes'))).toEqual([])
})
