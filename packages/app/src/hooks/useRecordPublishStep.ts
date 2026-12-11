import { useItemPublishStatus } from '@seedprotocol/publish'
import {
  getPublishRunStepIndex,
  PUBLISH_RUN_STEPS,
  publishRunContext,
  publishRunStepLabel,
} from '~/components/PublishProcess/publishRunSteps'

/**
 * Where one record's Seed publish is, for a feed map run's chip and confirm (0242). `starting`: the
 * run has reached this record, so a publish Seed hasn't begun yet reads as starting.
 */
export function useRecordPublishStep(seedLocalId: string | undefined, starting: boolean) {
  const { publishProcess, publishValue } = useItemPublishStatus(seedLocalId || undefined)
  const options = {
    isStarting: starting && !publishValue,
    errorStep: publishRunContext(publishProcess)?.errorStep,
  }
  return {
    label: publishRunStepLabel(publishValue, options),
    index: Math.min(getPublishRunStepIndex(publishValue, options), PUBLISH_RUN_STEPS.length - 1),
  }
}
