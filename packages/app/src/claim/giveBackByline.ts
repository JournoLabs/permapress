import type { KeptByline } from '~/claim/keptByline'
import { giveBack } from '~/claim/standInClaims'
import { formatPublishFailureMessage } from '~/helpers/formatPublishFailureMessage'
import { delayedCommitToast } from '~/helpers/toast'

/** *Give back the byline*, behind Undo (0137, 0348). `done` runs once it is sent, or has failed. */
export function giveBackByline(input: {
  claimUid: string
  /** Null when its posts don't name the claimer now, so giving it back changes none of them. */
  byline: Pick<KeptByline, 'name' | 'publicationName'> | null
  undone: () => void
  done: () => Promise<void> | void
}): void {
  const { claimUid, byline, undone, done } = input
  delayedCommitToast({
    text: byline
      ? `Byline given back. ${byline.publicationName}’s posts by ${byline.name} say “byline kept by ${byline.publicationName}” again.`
      : 'Byline given back.',
    undone,
    commit: async () => {
      try {
        await giveBack(claimUid)
      } catch (err) {
        throw new Error(`Couldn’t give back the byline. ${formatPublishFailureMessage(err)}`.trim())
      } finally {
        await done()
      }
    },
  })
}
