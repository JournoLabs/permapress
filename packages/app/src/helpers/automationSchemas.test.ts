import { describe, expect, test } from 'bun:test'
import {
  AUTOMATION_MODELS,
  AUTOMATION_SCHEMA_NAME,
  ensureAutomationSchemas,
} from './automationSchemas'

const account = { signer: { address: '0x0000000000000000000000000000000000000001' } } as never

function stubEnsure(missing: string[]) {
  const calls: Array<{ models: string[]; options: Record<string, unknown> | undefined }> = []
  const ensure = (async (models: string[], _account: unknown, options?: Record<string, unknown>) => {
    calls.push({ models, options })
    return { missing, registered: options?.dryRun ? [] : missing }
  }) as never
  return { ensure, calls }
}

describe('ensureAutomationSchemas', () => {
  test('names the PermaPress schema, as seedSchema.json does', () => {
    expect(AUTOMATION_SCHEMA_NAME).toBe('PermaPress')
    expect(AUTOMATION_MODELS).toEqual(['Post', 'Identity'])
  })

  test('everything registered: one dry run, no note, nothing sent', async () => {
    const { ensure, calls } = stubEnsure([])
    const notes: string[][] = []
    const result = await ensureAutomationSchemas({
      account,
      ensure,
      onRegistering: (missing) => notes.push(missing),
    })
    expect(result).toEqual({ missing: [], registered: [] })
    expect(calls).toEqual([
      { models: ['Post', 'Identity'], options: { schemaName: 'PermaPress', dryRun: true } },
    ])
    expect(notes).toEqual([])
  })

  test('something missing: says what, then registers it', async () => {
    const { ensure, calls } = stubEnsure(['string word_count'])
    const notes: string[][] = []
    const result = await ensureAutomationSchemas({
      account,
      ensure,
      onRegistering: (missing) => notes.push(missing),
    })
    expect(result.registered).toEqual(['string word_count'])
    expect(notes).toEqual([['string word_count']])
    expect(calls.map((c) => c.options)).toEqual([
      { schemaName: 'PermaPress', dryRun: true },
      { schemaName: 'PermaPress' },
    ])
  })

  test('no wallet: refuses before any read', async () => {
    const { ensure, calls } = stubEnsure([])
    await expect(ensureAutomationSchemas({ account: null, ensure })).rejects.toThrow(
      'Connect your wallet',
    )
    expect(calls).toEqual([])
  })
})
