import { ChevronDown } from 'lucide-react'
import { useCallback, useState, useMemo } from 'react'
import { Field, FieldInputProps } from 'react-final-form'
import { type IItem } from '@seedprotocol/sdk'
import { useItems } from '@seedprotocol/react'
import debug from 'debug'
import { UNNAMED } from '@permapress/imprint'

import { useTrashItems, isInTrash } from '~/helpers/trash'
import { formatSaveFailureMessage, isRelationTargetError } from '~/helpers/propertySave'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '~/components/ui/command'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '~/components/ui/popover'
import SelectIdentityOption from './SelectIdentityOption'
import SelectedIdentity from './SelectedIdentity'
import { usePublishPendingDiffContextOptional } from '~/contexts/PublishPendingDiffContext'
import { UnpublishedChangeDot } from '~/components/PublishProcess/UnpublishedChangeDot'
import { relationIds } from '~/helpers/relationIds'
import { listEntryId } from '~/helpers/portfolioLists'
import { authorEntries, removeAuthor, toggleAuthor } from '~/helpers/authorIds'
import { publishedWithNoByline } from '~/helpers/bylineAsk'
import { hasPublishedAnchorForPatch } from '~/helpers/easAttestationUrl'
import { useSavePostProperty } from '~/hooks/useSavePostProperty'

const logger = debug('permaPress:components:SelectIdentities')

/**
 * Seed takes any uid as an author, but refuses a local id with no seed on this device. The refusal
 * covers the whole list, so it can come from an author the edit didn't touch.
 */
const saveFailure = (err: unknown) =>
  isRelationTargetError(err)
    ? 'Couldn’t save that: an author on this post isn’t on this device any more. Remove that author first. Nothing was saved.'
    : formatSaveFailureMessage(err)

interface SelectIdentitiesProps {
  postId: string
  postUid?: string
}

const SelectIdentities: React.FC<SelectIdentitiesProps> = ({ postId, postUid }) => {
  const publishPendingCtx = usePublishPendingDiffContextOptional()

  const { save: persistAuthors } = useSavePostProperty({ propertyName: 'authors', postId, postUid })

  const [open, setOpen] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const { items: identities, isLoading: identitiesLoading } = useItems({
    modelName: 'Identity',
    includeEas: true,
    addressFilter: 'owned',
  })
  const trash = useTrashItems()
  const visibleIdentities = useMemo(
    () => identities?.filter((i: IItem<any>) => !isInTrash('Identity', i, trash)) ?? [],
    [identities, trash],
  )

  const saveAuthors = useCallback(
    async (value: string[], input: FieldInputProps<any, HTMLInputElement>) => {
      logger('saveAuthors', value)

      const previous = input.value
      input.onChange(value)

      try {
        await persistAuthors(value)
      } catch (err) {
        // The SDK put the value back; the picker follows it (0159: the reason stays under the field).
        logger('saveAuthors persist error', err)
        setSaveError(saveFailure(err))
        input.onChange(previous)
        return
      }
      setSaveError(null)
    },
    [persistAuthors],
  )

  return (
    <Field name={'authorIdentityIds'}>
      {({ input }) => {
        const authorIds = relationIds(input.value)
        // Trashed identities are matched too: the menu leaves them out, but the post still names them.
        const authors = authorEntries(authorIds, identities ?? [])

        return (
          <div>
            <div className="mb-1.75 flex w-full flex-row items-center gap-x-2">
              <label className="block text-[12.5px] font-semibold text-ink-3">
                Authors
              </label>
              {publishPendingCtx && (
                <UnpublishedChangeDot
                  pendingDiff={publishPendingCtx.pendingDiff}
                  pendingDiffLoading={publishPendingCtx.pendingDiffLoading}
                  propertyName="authors"
                  alternatePropertyNames={['authorIdentityIds']}
                />
              )}
            </div>
            <div className="mb-3 mt-2 flex min-h-8 flex-wrap gap-2">
              {authors.length > 0 ? (
                authors.map((author) => (
                  <SelectedIdentity
                    key={author.id}
                    id={author.identity ? listEntryId(author.identity) : author.id}
                    owned={author.identity !== null}
                    loading={identitiesLoading}
                    onRemove={() => void saveAuthors(removeAuthor(authorIds, author), input)}
                  />
                ))
              ) : identitiesLoading ? (
                <span className="text-[12.5px] text-ink-3">Loading…</span>
              ) : (
                <span className="text-[12.5px] text-ink-3">
                  {publishPendingCtx &&
                  publishedWithNoByline({
                    authors: input.value,
                    hasPublishedAnchor: hasPublishedAnchorForPatch({
                      isPublishedDisplay: publishPendingCtx.isPublishedDisplay,
                      itemOrRouteSeedUid: postUid,
                    }),
                    pendingAuthors: publishPendingCtx.pendingDiff.pendingProperties.find(
                      (p) => p.propertyName === 'authors',
                    ),
                  })
                    ? 'No byline. This post was published that way.'
                    : 'Nobody yet. Publish will ask.'}
                </span>
              )}
            </div>
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  role="combobox"
                  aria-expanded={open}
                  aria-label="Select authors"
                  className="imprint-field"
                >
                  <span className={authors.length > 0 ? 'truncate' : 'truncate text-ink-3'}>
                    {authors.length > 0
                      ? `${authors.length} author${authors.length === 1 ? '' : 's'} selected`
                      : 'Select authors...'}
                  </span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-ink-3" />
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search authors..." />
                  <CommandList>
                    <CommandEmpty>No identities found.</CommandEmpty>
                    <CommandGroup>
                      {visibleIdentities &&
                        visibleIdentities.length > 0 &&
                        visibleIdentities.map((identity: IItem<any>, index: number) => {
                          const identityId = listEntryId(identity)
                          const isSelected = authors.some((author) => author.identity === identity)

                          return (
                            <CommandItem
                              key={(identity as { uid?: string }).uid || identity.seedLocalId || index}
                              value={identityId}
                              onSelect={() => void saveAuthors(toggleAuthor(authorIds, identity), input)}
                              keywords={[
                                (identity as { displayName?: string }).displayName || UNNAMED.Identity,
                                identity.seedUid || '',
                                identity.seedLocalId || '',
                              ].filter(Boolean)}
                            >
                              <SelectIdentityOption
                                identity={identity}
                                selected={isSelected}
                              />
                            </CommandItem>
                          )
                        })}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            {saveError ? (
              <p className="mt-1.5 mb-0 text-[12.5px] text-ink-2" role="alert">
                {saveError}
              </p>
            ) : null}
          </div>
        )
      }}
    </Field>
  )
}

export default SelectIdentities
