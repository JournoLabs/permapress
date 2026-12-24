export type TestAnswerKind = 'publish' | 'hold' | 'skip' | 'fail'

/** What PermaPress would do with a tested item, and the server's sentence for a hold or failure. */
export type TestAnswer = { kind: TestAnswerKind; reason: string | null }

export const ANSWER_LABEL: Record<TestAnswerKind, string> = {
  publish: 'Would publish',
  hold: 'Would hold',
  skip: 'Would skip',
  fail: 'Would fail',
}

/** The server's held sentence for an empty required field; a listed test comes without `missing`. */
const MISSING_FIELD = /^Missing (title|slug|html)\b/

/**
 * Read a dry run. The server's run is always `Tested`: a held sentence and a failure both arrive
 * in `error`, so `heldAuthor` and `missing` are what tell them apart.
 */
export function testAnswer(r: {
  run?: { status: string; error: string | null; heldAuthor?: string | null } | null
  missing?: string[]
  skipped?: boolean
}): TestAnswer {
  if (r.skipped) return { kind: 'skip', reason: null }
  if (!r.run) throw new Error('The test returned no answer.')
  const reason = r.run.error?.trim() || null
  if (r.run.heldAuthor?.trim() || r.missing?.length || MISSING_FIELD.test(reason ?? '')) {
    return { kind: 'hold', reason }
  }
  if (reason || r.run.status === 'failed') return { kind: 'fail', reason }
  return { kind: 'publish', reason: null }
}
