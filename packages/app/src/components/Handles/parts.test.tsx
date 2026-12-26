// A handle's page draws in the record's own colour, as the app's lists and the public page do (0216).
import { expect, mock, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { resolveAccent } from '@permapress/imprint'
import type { HandleTarget } from './useHandles'

const UID = `0x${'ab'.repeat(32)}`
let accent: string | undefined
mock.module('@seedprotocol/react', () => ({
  useItemProperty: ({ propertyName }: { propertyName: string }) => ({
    property: propertyName === 'accent' ? { value: accent } : { value: 'Field Notes' },
  }),
}))

const { TargetMark, useTargetFacts } = await import('./parts')

const Row = ({ schema }: { schema: HandleTarget['schema'] }) => {
  const facts = useTargetFacts({ schema, item: { seedUid: UID, seedLocalId: 'local' } as HandleTarget['item'] })
  return <TargetMark schema={schema} name={facts.name} accent={facts.accent} />
}

for (const schema of ['publication', 'identity', 'portfolio'] as const) {
  test(`a ${schema} draws its uid’s colour, or the family its owner picked`, () => {
    accent = undefined
    expect(renderToStaticMarkup(<Row schema={schema} />)).toContain(resolveAccent(schema, { seedUid: UID }))
    accent = 'green'
    const picked = resolveAccent(schema, { seedUid: UID, accent })
    expect(picked).not.toBe(resolveAccent(schema, { seedUid: UID }))
    expect(renderToStaticMarkup(<Row schema={schema} />)).toContain(picked)
  })
}
