/**
 * Unit tests for helpers/propertySave.ts: how a field saves, and the line it shows when the save
 * is refused (0159).
 * Run: bun scripts/test-property-save.ts  (from repo root)
 */
import assert from 'node:assert/strict'
import { clearProperty, formatSaveFailureMessage, setAndSave } from '../packages/app/src/helpers/propertySave'

const named = (name: string, extra: Record<string, unknown> = {}) =>
  Object.assign(new Error('raw SDK text'), { name }, extra)

// 0.7.7's classes, matched by name.
assert.match(formatSaveFailureMessage(named('OwnershipError')), /^Couldn’t save that: the wallet you’re signed in with doesn’t own this\./)
assert.match(formatSaveFailureMessage(named('ItemPropertySaveValidationError')), /doesn’t take that value/)
assert.match(formatSaveFailureMessage(named('MetadataValidationError')), /doesn’t take that value/)
// The next release's write queue wraps the original class.
assert.equal(
  formatSaveFailureMessage(named('OutboxOpFailedError', { errorName: 'RelationTargetError' })),
  'Couldn’t save that: what it points to isn’t on this device any more. Nothing was saved.',
)
assert.equal(
  formatSaveFailureMessage(named('OutboxOpFailedError', { errorName: 'OwnershipError' })),
  formatSaveFailureMessage(named('OwnershipError')),
)
// Anything else: never the SDK's own text.
for (const e of [new Error('SQLITE_BUSY'), named('OutboxOpFailedError'), 'a string', null, undefined]) {
  assert.equal(formatSaveFailureMessage(e), 'Couldn’t save that. Nothing was saved.')
}
for (const e of [named('OwnershipError'), new Error('x')]) {
  const line = formatSaveFailureMessage(e)
  assert.ok(line.startsWith('Couldn’t'), 'a failure starts with Couldn’t (0159)')
  assert.ok(!line.includes('raw SDK text'))
}

// setValue when the property has it: it saves even when the value is already shown.
{
  const calls: string[] = []
  const property = {
    value: 'same' as unknown,
    setValue(v: unknown) {
      calls.push(`setValue ${String(v)}`)
    },
    async save() {
      calls.push('save')
    },
  }
  await setAndSave(property, 'same')
  assert.deepEqual(calls, ['setValue same', 'save'])
  assert.equal(property.value, 'same', 'setValue, not assignment')
}

// setValue gets the value alone: SDK 0.7.9 dropped the `before` option.
{
  const seen: unknown[][] = []
  const property = {
    value: 'typed' as unknown,
    setValue(...args: unknown[]) {
      seen.push(args)
    },
    async save() {},
  }
  await setAndSave(property, 'typed')
  assert.deepEqual(seen, [['typed']])
}

// Without setValue, assigning is what starts the save.
{
  const property = { value: 'old' as unknown, save: async () => {} }
  await setAndSave(property, 'new')
  assert.equal(property.value, 'new')
}

// A refused save rejects with the SDK's error, so the caller can show it.
{
  const refusal = named('OwnershipError')
  const property = {
    value: 'old' as unknown,
    setValue() {},
    save: () => Promise.reject(refusal),
  }
  await assert.rejects(setAndSave(property, 'new'), (e) => e === refusal)
}

// No save method: resolves.
await setAndSave({ value: null }, 'x')

// Remove clears without retracting (Seed ADR 0021): Publish attests the empty value.
{
  const calls: unknown[][] = []
  await clearProperty({ clear: async (...args: unknown[]) => void calls.push(args) }, 'seed-1')
  assert.deepEqual(calls, [[]])
  const refusal = named('OwnershipError')
  await assert.rejects(clearProperty({ clear: () => Promise.reject(refusal) }), (e) => e === refusal)
}

console.log('ok — property save tests passed')
