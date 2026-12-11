import { useMemo } from 'react'
import { useRuns } from '@permapress/runs/react'
import { perfSpan } from '~/helpers/perfProfile'
import {
  resultOf,
  stepOf,
  type AddWorkInput,
  type AddWorkResult,
  type AddWorkStep,
} from '~/services/addPortfolioWork/addPortfolioWorkRun'
import { runs } from '~/services/runs/appRuns'

export type AddWorkRun = {
  step: AddWorkStep
  result?: AddWorkResult
  /** Images left out of the copy for being over the cap. */
  droppedImages?: number
}

/** A row reports how a run ended only in the page load it ended in; runs are kept for longer. */
const LOADED_AT = Date.now()

/** Starts one run, or joins the clip's live one. Resolves with how it ended; never rejects. */
export async function startAddWork(input: AddWorkInput): Promise<AddWorkResult> {
  // The run is a span in the profile (helpers/perfProfile.ts).
  const endRun = perfSpan('addWork.run')
  let result: AddWorkResult = 'failed'
  try {
    const { id } = await runs.start('add-work', input, { dedupeKey: input.clipId, subjects: [input.clipId] })
    result = resultOf(await runs.wait(id, { ended: true })).result
  } catch (err) {
    console.warn('Add work didn’t start', err)
  }
  endRun({ detail: { result } })
  return result
}

/** The newest run of this clip: its step while going, how it ended if that was in this page load. */
export function useAddWorkRun(clipId: string | undefined): AddWorkRun | undefined {
  const [run] = useRuns(runs, { kind: 'add-work', subject: clipId ?? '' })
  const step = run ? stepOf(run) : undefined
  const ended = run && step === 'done' && run.updatedAt >= LOADED_AT ? resultOf(run) : undefined
  return useMemo(
    () => (!step || (step === 'done' && !ended) ? undefined : { step, result: ended?.result, droppedImages: ended?.droppedImages }),
    [step, ended?.result, ended?.droppedImages],
  )
}
