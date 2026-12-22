import { FC, useMemo, useRef, useState } from 'react'
import type { IItem } from '@seedprotocol/sdk'
import { useItems } from '@seedprotocol/react'
import { Button, underlineActionClass } from '~/components/ui/button'
import IdentityAvatar from '~/components/Identity/IdentityAvatar'
import {
  bylineId,
  bylineIdForName,
  readLastByline,
  suggestedByline,
  writeLastByline,
  type CreatedByline,
} from '~/helpers/bylineAsk'
import { createIdentity } from '~/helpers/createIdentity'
import { formatSaveFailureMessage } from '~/helpers/propertySave'
import { useTrashItems, isInTrash } from '~/helpers/trash'
import { useSavePostProperty } from '~/hooks/useSavePostProperty'
import { UNNAMED } from '@permapress/imprint'

type Props = {
  postId: string
  postUid?: string
  /** The post's publication, for the house-copy line. */
  publicationName?: string | null
  /** Starts the run. `authors` has been written by then. */
  onPublish: () => void
  onCancel: () => void
}

type Step = 'ask' | 'new' | 'none'

const displayName = (identity: IItem<any>) =>
  (identity as { displayName?: string }).displayName || UNNAMED.Identity

/**
 * Publish's question when a post names nobody (0249): who wrote it, with the last byline
 * suggested and the button naming the choice; a name field when there is no identity; and, at
 * the foot, the quiet way to publish with no byline, behind its confirm.
 */
const PublishBylineAsk: FC<Props> = ({ postId, postUid, publicationName, onPublish, onCancel }) => {
  const { items: identities } = useItems({
    modelName: 'Identity',
    includeEas: true,
    addressFilter: 'owned',
  })
  const trash = useTrashItems()
  const mine = useMemo(
    () => identities?.filter((i: IItem<any>) => !isInTrash('Identity', i, trash)) ?? [],
    [identities, trash],
  )

  const { save: saveAuthors } = useSavePostProperty({ propertyName: 'authors', postId, postUid })

  const [chosenStep, setStep] = useState<Step | null>(null)
  const step: Step = chosenStep ?? (mine.length > 0 ? 'ask' : 'new')
  /** Where the name field's Back goes, and whose name it asks for. */
  const [from, setFrom] = useState<'ask' | 'none'>('ask')
  const [chosen, setChosen] = useState<string | null>(null)
  const [lastByline] = useState(readLastByline)
  const pick = chosen ?? suggestedByline(mine, lastByline)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** The identity the name field created, so a try after a failed save doesn't make another. */
  const createdByline = useRef<CreatedByline>(null)

  const go = (next: Step, nextFrom: 'ask' | 'none' = 'ask', nextName = '') => {
    setError(null)
    createdByline.current = null
    setFrom(nextFrom)
    if (next === 'new') setName(nextName)
    setStep(next)
  }

  const publishAs = async (identityIds: string[] | (() => Promise<string[]>)) => {
    setBusy(true)
    setError(null)
    try {
      const ids = typeof identityIds === 'function' ? await identityIds() : identityIds
      await saveAuthors(ids)
      if (ids[0]) writeLastByline(ids[0])
    } catch (err) {
      setError(formatSaveFailureMessage(err))
      setBusy(false)
      return
    }
    onPublish()
  }

  const pickedName = displayName(mine.find((i: IItem<any>) => bylineId(i) === pick) ?? ({} as IItem<any>))
  const typed = name.trim()
  const house = publicationName?.trim()

  const noBylineFoot = (
    <div className="mt-3.5 border-t border-rule pt-2.5">
      <button
        type="button"
        className="border-0 bg-transparent p-0 text-[12px] text-ink-3 hover:text-ink"
        onClick={() => go('none')}
      >
        Publish with no byline…
      </button>
    </div>
  )

  const errorLine = error ? (
    <p className="mt-2.5 mb-0 text-[12.5px] text-danger" role="alert">
      {error}
    </p>
  ) : null

  if (step === 'none') {
    return (
      <div role="group" aria-labelledby="byline-ask-h">
        <h2 id="byline-ask-h" className="m-0 mb-2 text-[16px] font-extrabold tracking-[-0.02em] text-ink">
          Publish with no byline?
        </h2>
        <p className="m-0 mb-2.5 text-[13.5px] text-ink-2">
          The page prints no name, and the post won’t appear on any identity page. The record still
          shows which account signed it.
        </p>
        <p className="m-0 mb-2.5 text-[13.5px] font-bold text-ink">This version keeps no byline for good.</p>
        <p className="m-0 text-[12.5px] text-ink-3">
          If this is house copy,{' '}
          <button type="button" className={underlineActionClass} onClick={() => go('new', 'none', house ?? '')}>
            {house ? `an identity named for ${house}` : 'an identity named for the publication'}
          </button>{' '}
          prints that name instead.
        </p>
        <div className="mt-4 flex items-center justify-end gap-3.5">
          <button
            type="button"
            className="border-0 bg-transparent p-0 text-[12.5px] font-semibold text-ink-3 hover:text-ink"
            onClick={() => go(mine.length > 0 ? 'ask' : 'new')}
          >
            Back
          </button>
          <Button type="button" variant="outline" size="verb" autoFocus onClick={onPublish}>
            Publish with no byline
          </Button>
        </div>
      </div>
    )
  }

  if (step === 'new') {
    const back = mine.length > 0 || from === 'none'
    return (
      <form
        aria-labelledby="byline-ask-h"
        onSubmit={(e) => {
          e.preventDefault()
          if (!typed || busy) return
          void publishAs(async () => [
            await bylineIdForName(createdByline, typed, (displayName) => createIdentity({ displayName })),
          ])
        }}
      >
        <h2 id="byline-ask-h" className="m-0 mb-0.5 text-[16px] font-extrabold tracking-[-0.02em] text-ink">
          Who wrote this?
        </h2>
        <p className="m-0 mb-3 text-[12.5px] text-ink-3">A published version keeps its byline.</p>
        <label htmlFor="byline-ask-name" className="mb-1 block text-[12px] text-ink-3">
          {from === 'none' ? 'The name as it will print' : 'Your name as it will print'}
        </label>
        <input
          id="byline-ask-name"
          className="imprint-field text-[15px] font-bold"
          value={name}
          autoComplete={from === 'none' ? 'off' : 'name'}
          autoFocus
          onChange={(e) => setName(e.target.value)}
        />
        <p className="mt-2 mb-0 text-[12.5px] text-ink-3">
          This also publishes an identity: a public page under this name that lists the posts it signs.
          A photo and bio can come later.
        </p>
        {typed ? (
          <ul className="m-0 mt-3 list-none border-t border-rule p-0">
            <li className="flex items-center gap-2 border-b border-rule py-1.5 text-[13px] font-semibold">
              <span className="truncate">{typed}</span>
              <span className="ml-auto text-[12px] font-medium text-ink-3">Identity</span>
            </li>
            <li className="flex items-center gap-2 border-b border-rule py-1.5 text-[13px] font-semibold">
              <span className="truncate text-ink-2">This post</span>
              <span className="ml-auto text-[12px] font-medium text-ink-3">Post</span>
            </li>
          </ul>
        ) : null}
        {errorLine}
        <div className="mt-4 flex items-center justify-end gap-3.5">
          <button
            type="button"
            className="border-0 bg-transparent p-0 text-[12.5px] font-semibold text-ink-3 hover:text-ink"
            onClick={() => (back ? go(from === 'none' ? 'none' : 'ask') : onCancel())}
          >
            {back ? 'Back' : 'Cancel'}
          </button>
          <Button type="submit" size="verb" disabled={!typed || busy} className="max-w-full truncate">
            {typed ? `Publish as ${typed}` : 'Publish as…'}
          </Button>
        </div>
        {from === 'none' ? null : noBylineFoot}
      </form>
    )
  }

  return (
    <div>
      <h2 id="byline-ask-h" className="m-0 mb-0.5 text-[16px] font-extrabold tracking-[-0.02em] text-ink">
        Who wrote this?
      </h2>
      <p className="m-0 mb-3 text-[12.5px] text-ink-3">A published version keeps its byline.</p>
      <div role="radiogroup" aria-labelledby="byline-ask-h" className="border-t border-rule">
        {mine.map((identity: IItem<any>) => {
          const id = bylineId(identity)
          const isLast = lastByline != null && (identity.seedUid === lastByline || identity.seedLocalId === lastByline)
          return (
            <label
              key={id}
              className="flex cursor-pointer items-center gap-2.5 border-b border-rule px-0.5 py-2 hover:bg-wash"
            >
              <input
                type="radio"
                name="byline-ask"
                value={id}
                checked={id === pick}
                autoFocus={id === pick}
                onChange={() => setChosen(id)}
                className="m-0 accent-ink"
              />
              <IdentityAvatar identityId={id} width={24} height={24} />
              <span className="min-w-0">
                <span className="block truncate font-bold tracking-[-0.012em] text-ink">{displayName(identity)}</span>
                {isLast ? <span className="block text-[12px] text-ink-3">Your last byline</span> : null}
              </span>
            </label>
          )
        })}
        <button
          type="button"
          className="block w-full border-0 border-b border-rule bg-transparent px-0.5 py-2 text-left text-[13px] font-semibold text-ink-2 hover:bg-wash hover:text-ink"
          onClick={() => go('new')}
        >
          New identity…
        </button>
      </div>
      {errorLine}
      <div className="mt-4 flex items-center justify-end gap-3.5">
        <button
          type="button"
          className="border-0 bg-transparent p-0 text-[12.5px] font-semibold text-ink-3 hover:text-ink"
          onClick={onCancel}
        >
          Cancel
        </button>
        <Button
          type="button"
          size="verb"
          disabled={!pick || busy}
          className="max-w-full truncate"
          onClick={() => pick && void publishAs([pick])}
        >
          Publish as {pickedName}
        </Button>
      </div>
      {noBylineFoot}
    </div>
  )
}

export default PublishBylineAsk
