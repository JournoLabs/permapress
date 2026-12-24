// 0061, 0083: a publication's row prints its address, `{slug}-{trunc}`, whether or not it sealed a
// slug. The bare slug is a 404.
import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { identityPath, publicationPath } from '@permapress/imprint'
import DirectoryRow from './DirectoryRow'

const UID = '0xa56acdac90b2e44d7a8f05c3e19d2b7a6e40c8f1d3925e7b0a4c6d81f2e3b5a9'

const publication = (data: Record<string, unknown>) => {
  const seed = { seedUid: UID, data }
  return renderToStaticMarkup(
    <DirectoryRow kind="publication" seed={seed} href={publicationPath(seed)} latestChildSeal={0} />,
  )
}

test('a publication prints the address it links to, with a sealed slug or without', () => {
  for (const [data, address] of [
    [{ name: 'The Ledger', slug: 'ledger' }, 'ledger-a56acdac'],
    [{ name: 'The Ledger' }, 'the-ledger-a56acdac'],
  ] as const) {
    const html = publication(data)
    expect(html).toContain(`href="/${address}"`)
    expect(html).toContain(`>${address}</span>`)
  }
})

test('an identity prints its bio and no address', () => {
  const seed = { seedUid: UID, data: { name: 'Ada', bio: 'Writes about engines.' } }
  const html = renderToStaticMarkup(
    <DirectoryRow kind="identity" seed={seed} href={identityPath(seed)} latestChildSeal={0} />,
  )
  expect(html).toContain('Writes about engines.')
  expect(html).not.toContain('font-mono')
})
