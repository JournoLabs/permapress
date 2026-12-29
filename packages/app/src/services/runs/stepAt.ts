import type { RunRow, RunView } from 'durable-runs'

/** What a run's place is read from. Only a live run's view has `steps`. */
export type RunPlace = Pick<RunRow, 'currentStep' | 'failedStep'> & Partial<Pick<RunView, 'steps'>>

/**
 * The step a run is at. A run parked for an answer has neither a current nor a failed step on its
 * row, so its place is the step the journal holds started and unfinished. Undefined before a step
 * and between two.
 */
export function stepAt(run: RunPlace): string | undefined {
  return (
    run.currentStep?.key ??
    run.failedStep ??
    run.steps?.filter((step) => step.status === 'started').at(-1)?.key
  )
}
