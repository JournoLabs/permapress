import type { PublishLockHolder, PublishProcessRecord } from '@seedprotocol/publish'
import { getPublishRunStepIndex, isRecoverableAttestationRecord, PUBLISH_RUN_STEPS } from '~/components/PublishProcess/publishRunSteps'
import { activityDetailHref } from '~/helpers/activityProcesses'
import { publishStateContext, publishStateValue } from '~/helpers/persistedSnapshot'
import type { CardRun } from '~/helpers/runningCard'

/** 0077's steps as the verb a failure names. */
const FAILED_VERB = ['prepare', 'upload', 'attest'] as const

/**
 * A publish whose tab closed and that no open tab picked up (0304). A reload restores it, or marks
 * one it can't resume interrupted; neither helps while this tab's wallet can't run it.
 */
export const NO_TAB_LINE = {
  reload: 'Its tab closed and no open tab picked it up. Reload to pick it up.',
  connect: 'Waiting for your sign-in. It carries on here once you connect.',
  switchAccount: (address: string) =>
    `Started from ${address.slice(0, 6)}…${address.slice(-4)}. It carries on here once you switch to that account.`,
} as const

/**
 * What a saved run no tab holds waits for, and its line. `walletAddresses` is every address this
 * tab's publish wallet may publish as; null with no wallet registered, undefined when not read. Seed
 * 0.8.4 restores or takes over a publish only in a tab whose wallet publishes as the run's address,
 * so a reload can't help when it doesn't.
 */
export function noTabWait(
  record: Pick<PublishProcessRecord, 'persistedSnapshot'>,
  walletAddresses: ReadonlySet<string> | null | undefined,
): { line: string; waitsForWallet?: true } {
  if (walletAddresses === null) return { line: NO_TAB_LINE.connect, waitsForWallet: true }
  const address = publishStateContext(record.persistedSnapshot)?.address
  if (typeof address === 'string' && address && walletAddresses && !walletAddresses.has(address.toLowerCase())) {
    return { line: NO_TAB_LINE.switchAccount(address), waitsForWallet: true }
  }
  return { line: NO_TAB_LINE.reload }
}

/**
 * A Seed publish as a card row, or null when it isn't the card's: one that ended before this page
 * load. `since` is when this tab first saw its step, as the row's seconds count from there.
 * `holder` is which tab runs it (0304); unknown counts as this tab's.
 */
export function publishCardRun(input: {
  record: PublishProcessRecord
  name: string
  loadedAt: number
  stepSince: (step: string) => number
  holder?: PublishLockHolder
  /** As `noTabWait` takes them. */
  walletAddresses?: ReadonlySet<string> | null
}): CardRun | null {
  const { record, name, loadedAt } = input
  const base = {
    key: `publish:${record.id}`,
    name,
    href: activityDetailHref({ type: 'publish', record }),
    needs: 'tab' as const,
    startedAt: record.startedAt,
  }
  const value = publishStateValue(record.persistedSnapshot)
  const index = Math.min(
    getPublishRunStepIndex(value, { errorStep: record.errorStep }),
    PUBLISH_RUN_STEPS.length - 1,
  )

  if (record.status === 'in_progress') {
    // No tab runs it: a reload restores it, or marks it interrupted when it can't resume.
    if (input.holder === 'none') return { ...base, phase: 'stopped', ...noTabWait(record, input.walletAddresses) }
    const elsewhere = input.holder === 'other-tab' ? { elsewhere: true } : {}
    if (isRecoverableAttestationRecord(record)) {
      return {
        ...base,
        ...elsewhere,
        phase: 'failed',
        line: 'Couldn’t attest. Open it to try again.',
        waitsForRetry: true,
      }
    }
    const step = PUBLISH_RUN_STEPS[index]!.name
    return { ...base, ...elsewhere, phase: 'live', step, since: input.stepSince(`${record.id}:${step}`) }
  }
  // Ended before this page load: Runs has it.
  if ((record.completedAt ?? record.updatedAt ?? 0) < loadedAt) return null
  if (record.status === 'completed') return { ...base, phase: 'done', line: 'Published', sealed: true }
  if (record.status === 'interrupted') {
    return { ...base, phase: 'failed', line: 'Stopped before it finished. Publish again to finish it.' }
  }
  const verb = FAILED_VERB[index] ?? 'publish'
  return {
    ...base,
    phase: 'failed',
    // Ended, so there is nothing to retry.
    line: verb === 'attest' ? 'Couldn’t attest. Publish again to start over.' : `Couldn’t ${verb}. Nothing was published.`,
  }
}
