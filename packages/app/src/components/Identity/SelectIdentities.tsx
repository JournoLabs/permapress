import { ChevronDown } from 'lucide-react'
import { useCallback, useState, useMemo } from 'react'
import { Field, FieldInputProps } from 'react-final-form'
import { type IItem } from '@seedprotocol/sdk'
import { useItems } from '@seedprotocol/react'
import debug from 'debug'

import { useTrashItems, isInTrash } from '~/helpers/trash'
import { formatSaveFailureMessage } from '~/helpers/propertySave'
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
import { publishedWithNoByline } from '~/helpers/bylineAsk'
import { hasPublishedAnchorForPatch } from '~/helpers/easAttestationUrl'
import { useSavePostProperty } from '~/hooks/useSavePostProperty'

const logger = debug('permaPress:components:SelectIdentities')

interface SelectIdentitiesProps {
  postId: string
  postUid?: string
}

const SelectIdentities: React.FC<SelectIdentitiesProps> = ({ postId, postUid }) => {
  const publishPendingCtx = usePublishPendingDiffContextOptional()

  const { save: persistAuthors } = useSavePostProperty({ propertyName: 'authors', postId, postUid })

  const [open, setOpen] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const { items: identities } = useItems({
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
    async (value: IItem<any>[], input: FieldInputProps<any, HTMLInputElement>) => {
      logger('saveAuthors', value)

      const postAuthorsValueArray = value.map((identityOption) =>
        identityOption.seedUid || identityOption.seedLocalId,
      )

      const previous = input.value
      input.onChange(postAuthorsValueArray)

      try {
        await persistAuthors(postAuthorsValueArray)
      } catch (err) {
        // The SDK put the value back; the picker follows it (0159: the reason stays under the field).
        logger('saveAuthors persist error', err)
        setSaveError(formatSaveFailureMessage(err))
        input.onChange(previous)
        return
      }
      setSaveError(null)
    },
    [persistAuthors],
  )

  const getSelectedOptionsFromInputValue = useCallback(
    (identityIds: string | string[]): IItem<any>[] => {
      if (!identityIds || !identities || identities.length === 0) {
        return []
      }
      const identityOptions: IItem<any>[] = []
      for (const identitySeedId of relationIds(identityIds)) {
        const identity = identities.find(
          (identity: IItem<any>) =>
            identity.seedUid === identitySeedId || identity.seedLocalId === identitySeedId,
        )
        if (!identity) {
          continue
        }
        identityOptions.push(identity)
      }

      return identityOptions
    },
    [identities],
  )

  const toggleIdentity = useCallback(
    (identity: IItem<any>, selectedOptions: IItem<any>[], input: FieldInputProps<any, HTMLInputElement>) => {
      const identityId = identity.seedUid || identity.seedLocalId
      const isSelected = selectedOptions.some(
        (opt) => (opt.seedUid || opt.seedLocalId) === identityId,
      )

      let newOptions: IItem<any>[]
      if (isSelected) {
        newOptions = selectedOptions.filter(
          (opt) => (opt.seedUid || opt.seedLocalId) !== identityId,
        )
      } else {
        newOptions = [...selectedOptions, identity]
      }

      saveAuthors(newOptions, input)
    },
    [saveAuthors],
  )

  return (
    <Field name={'authorIdentityIds'}>
      {({ input }) => {
        const selectedOptions = getSelectedOptionsFromInputValue(input.value)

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
              {selectedOptions.length > 0 ? (
                selectedOptions.map((identityOption) => (
                  <SelectedIdentity
                    key={identityOption.seedUid || identityOption.seedLocalId}
                    identityOption={identityOption}
                  />
                ))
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
                  <span className={selectedOptions.length > 0 ? 'truncate' : 'truncate text-ink-3'}>
                    {selectedOptions.length > 0
                      ? `${selectedOptions.length} author${selectedOptions.length === 1 ? '' : 's'} selected`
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
                          const identityId = identity.seedUid || identity.seedLocalId
                          const isSelected = selectedOptions.some(
                            (opt) => (opt.seedUid || opt.seedLocalId) === identityId,
                          )

                          return (
                            <CommandItem
                              key={(identity as { uid?: string }).uid || identity.seedLocalId || index}
                              value={identityId}
                              onSelect={() => toggleIdentity(identity, selectedOptions, input)}
                              keywords={[
                                (identity as { displayName?: string }).displayName || '',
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
