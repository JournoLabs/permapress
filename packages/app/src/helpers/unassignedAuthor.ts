/** What a name nobody assigned does (0184). Lives on the pipeline, beside When. */
export type UnassignedAuthorMode = 'hold' | 'as_identity' | 'name_only' | 'as_stand_in'

export type UnassignedAuthor = {
  mode: UnassignedAuthorMode
  /** The identity `as_identity` publishes as: a seed uid, or a local id until Save. */
  ref?: string
  /** Its name, printed in the byline. */
  name?: string
}

/**
 * The choices to list, in order. Publishing under a new stand-in is offered where a stand-in can be
 * claimed, because its fact promises that (0251); a feed already set to it keeps it listed.
 */
export const offeredUnassignedModes = (current: UnassignedAuthorMode, claims: boolean): UnassignedAuthorMode[] =>
  (['hold', 'as_identity', 'name_only', 'as_stand_in'] as const).filter(
    (mode) => mode !== 'as_stand_in' || claims || current === mode,
  )

export const HOLD_UNASSIGNED: UnassignedAuthor = { mode: 'hold' }

export function parseUnassignedAuthor(input: {
  unassignedAuthor?: string | null
  unassignedAuthorRef?: string | null
  unassignedAuthorName?: string | null
}): UnassignedAuthor {
  const mode = input.unassignedAuthor
  if (mode === 'name_only' || mode === 'as_stand_in') return { mode }
  if (mode === 'as_identity' && input.unassignedAuthorRef?.trim()) {
    return {
      mode,
      ref: input.unassignedAuthorRef.trim(),
      name: input.unassignedAuthorName?.trim() || undefined,
    }
  }
  return HOLD_UNASSIGNED
}

export function unassignedAuthorBody(choice: UnassignedAuthor): {
  unassignedAuthor: UnassignedAuthorMode
  unassignedAuthorRef?: string
  unassignedAuthorName?: string
} {
  if (choice.mode !== 'as_identity') return { unassignedAuthor: choice.mode }
  return {
    unassignedAuthor: 'as_identity',
    unassignedAuthorRef: choice.ref,
    unassignedAuthorName: choice.name,
  }
}

export function sameUnassignedAuthor(a: UnassignedAuthor, b: UnassignedAuthor): boolean {
  return a.mode === b.mode && (a.mode !== 'as_identity' || a.ref === b.ref)
}

/** The choice with its identity's local id swapped for its uid; the same object when it isn't. */
export function swapUnassignedRef(
  choice: UnassignedAuthor,
  swaps: ReadonlyMap<string, string>,
): UnassignedAuthor {
  const uid = choice.mode === 'as_identity' && choice.ref ? swaps.get(choice.ref) : undefined
  return uid ? { ...choice, ref: uid } : choice
}

/**
 * Whether a run the server holds for a name needs Assign, not Try again. Under a stand-in choice
 * Try again makes the stand-in, unless stand-ins are off or the name looks like someone's (0251).
 */
export const holdsForAssign = (
  mode: UnassignedAuthorMode | null | undefined,
  { standIns = false, error }: { standIns?: boolean; error?: string | null } = {},
): boolean => {
  if (mode === 'as_stand_in') return !standIns || / looks like .+ Say who wrote it\.$/.test(error ?? '')
  return !mode || mode === 'hold'
}

/** What a Re-publish that follows the feed's choice does: the server makes no stand-in for one, and holds. */
export const republishDefault = (choice: UnassignedAuthor): UnassignedAuthor =>
  choice.mode === 'as_stand_in' ? HOLD_UNASSIGNED : choice

/** The fact under the 0184 sentence. */
export function unassignedAuthorFact(choice: UnassignedAuthor, publicationName = 'This publication'): string {
  switch (choice.mode) {
    case 'as_stand_in':
      return `${publicationName} publishes a public identity for each new name, with nobody checking it first, and keeps that byline until the person claims it. Their posts then show the identity they claimed it with. No post changes.`
    case 'as_identity':
      return 'The byline is that identity, for good: a published version can’t change. Assigning the real author later changes their next items, not that one.'
    case 'name_only':
      return 'The byline prints the name from the feed, and the post names no identity, so it won’t appear on anyone’s identity page. Assigning later changes the next items, not that one.'
    default:
      return 'It waits in Runs as Held until you say who wrote it. Nothing is published under a name you haven’t chosen.'
  }
}

/** The status line's addition while runs wait for an author (0184; 0138 counts what waits on you). */
export function heldAuthorFact(count: number | undefined): string {
  if (!count) return ''
  return count === 1
    ? ' 1 item is waiting for you to say who wrote it.'
    : ` ${count} items are waiting for you to say who wrote them.`
}

/** What happens to the names still unassigned, under the commit row and in the confirm (0184). */
export function unassignedNamesFact(
  unassigned: number,
  choice: UnassignedAuthor,
): string | null {
  if (unassigned === 0) return null
  const names = unassigned === 1 ? '1 name isn’t' : `${unassigned} names aren’t`
  const then =
    choice.mode === 'as_identity'
      ? `their items will publish as ${choice.name?.trim() || 'the identity you chose'}`
      : choice.mode === 'name_only'
        ? 'their items will publish with the name only'
        : choice.mode === 'as_stand_in'
          ? 'their items will publish under new kept bylines'
          : 'their items will be held for you when they arrive'
  return `${names} assigned yet; ${then}.`
}
