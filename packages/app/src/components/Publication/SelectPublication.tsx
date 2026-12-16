import { ChevronDown, Check, X } from 'lucide-react'
import { useCallback, useState, useMemo, type FC } from 'react'
import { Field, FieldInputProps } from 'react-final-form'
import { type IItem } from '@seedprotocol/sdk'
import { useItem, useItems, useItemProperty, useCreateItemProperty } from '@seedprotocol/react'

import { useTrashItems, isInTrash } from '~/helpers/trash'
import { formatSaveFailureMessage, setAndSave, type SavableProperty } from '~/helpers/propertySave'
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
import { usePublishPendingDiffContextOptional } from '~/contexts/PublishPendingDiffContext'
import { UnpublishedChangeDot } from '~/components/PublishProcess/UnpublishedChangeDot'
import { requestPublishPendingDiffRefresh } from '~/helpers/requestPublishPendingDiffRefresh'
import PublicationLogoThumbnail from '~/components/Publication/PublicationLogoThumbnail'
import { UNNAMED } from '@permapress/imprint'

/**
 * Whether a post's stored `publication` names this title. A post that chose a draft stored its local
 * id; once the title is published its list id is the uid, so either id counts.
 */
export function storedPublicationIs(
  stored: string | null | undefined,
  publication: Pick<IItem<any>, 'seedLocalId' | 'seedUid'>,
): boolean {
  return !!stored && (stored === publication.seedUid || stored === publication.seedLocalId)
}

type Props = {
  postSeedLocalId: string
  postSeedUid?: string | null
}

const SelectPublication: FC<Props> = ({ postSeedLocalId, postSeedUid }) => {
  const publishPendingCtx = usePublishPendingDiffContextOptional()

  const { item: post } = useItem({
    modelName: 'Post',
    seedLocalId: postSeedLocalId,
    seedUid: postSeedUid ?? undefined,
  })

  const { property: publicationProperty } = useItemProperty({
    propertyName: 'publication',
    seedLocalId: postSeedLocalId,
    seedUid: postSeedUid ?? undefined,
  })

  const { create: createItemProperty } = useCreateItemProperty()

  const [open, setOpen] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const { items: publications } = useItems({
    modelName: 'Publication',
    includeEas: true,
    addressFilter: 'owned',
  })
  const trash = useTrashItems()
  const visiblePublications = useMemo(
    () => publications?.filter((p: IItem<any>) => !isInTrash('Publication', p, trash)) ?? [],
    [publications, trash],
  )

  const savePublication = useCallback(
    async (publicationId: string | null, input: FieldInputProps<any, HTMLInputElement>) => {
      const previous = (input.value as string | null) || null
      input.onChange(publicationId)

      try {
        if (publicationProperty) {
          await setAndSave(publicationProperty as unknown as SavableProperty, publicationId)
        } else if (post && (postSeedLocalId || postSeedUid)) {
          const created = createItemProperty({
            propertyName: 'publication',
            modelName: 'Post',
            seedLocalId: postSeedLocalId || undefined,
            seedUid: postSeedUid ?? undefined,
            propertyValue: publicationId,
          })
          if (created) await setAndSave(created as unknown as SavableProperty, publicationId)
        }
      } catch (e) {
        // The SDK put the value back; the picker follows it (0159: the reason stays under the field).
        console.warn('Couldn’t save Post.publication', e)
        setSaveError(formatSaveFailureMessage(e))
        input.onChange(previous)
        return
      }
      setSaveError(null)

      requestPublishPendingDiffRefresh({ seedLocalId: postSeedLocalId })
    },
    [publicationProperty, createItemProperty, post, postSeedLocalId, postSeedUid],
  )

  const getSelectedPublication = useCallback(
    (publicationId: string | null | undefined): IItem<any> | null => {
      if (!publicationId || !publications || publications.length === 0) {
        return null
      }
      return publications.find((p: IItem<any>) => storedPublicationIs(publicationId, p)) ?? null
    },
    [publications],
  )

  const selectPublication = useCallback(
    (
      publication: IItem<any> | null,
      input: FieldInputProps<any, HTMLInputElement>,
    ) => {
      const id = publication ? publication.seedUid || publication.seedLocalId : null
      void savePublication(id, input)
      setOpen(false)
    },
    [savePublication],
  )

  return (
    <Field name="publicationId">
      {({ input }) => {
        const selectedPublication = getSelectedPublication(input.value)

        return (
          <div>
            <div className="mb-1.75 flex w-full flex-row items-center gap-x-2">
              <label className="block text-[12.5px] font-semibold text-ink-3">
                Publication
              </label>
              {publishPendingCtx && (
                <UnpublishedChangeDot
                  pendingDiff={publishPendingCtx.pendingDiff}
                  pendingDiffLoading={publishPendingCtx.pendingDiffLoading}
                  propertyName="publication"
                  alternatePropertyNames={['publicationId']}
                />
              )}
            </div>
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  role="combobox"
                  aria-expanded={open}
                  aria-label="Select publication"
                  className="imprint-field"
                >
                  <span className={selectedPublication ? 'truncate' : 'truncate text-ink-3'}>
                    {selectedPublication ? (
                      <span className="flex items-center gap-2">
                        <PublicationLogoThumbnail
                          seedLocalId={selectedPublication.seedLocalId || ''}
                          seedUid={selectedPublication.seedUid}
                          accent={(selectedPublication as { accent?: unknown }).accent}
                          label={
                            (selectedPublication as { name?: string }).name ||
                            UNNAMED.Publication
                          }
                        />
                        {(selectedPublication as { name?: string }).name ||
                          UNNAMED.Publication}
                      </span>
                    ) : (
                      'Select publication...'
                    )}
                  </span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-ink-3" />
                </button>
              </PopoverTrigger>
              <PopoverContent
                className="w-[var(--radix-popover-trigger-width)] p-0"
                align="start"
              >
                <Command>
                  <CommandInput placeholder="Search publications..." />
                  <CommandList>
                    <CommandEmpty>No publications found.</CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        value="__none__"
                        onSelect={() => selectPublication(null, input)}
                        keywords={['none', 'clear', 'remove']}
                      >
                        <span
                          className={
                            !input.value ? 'font-semibold text-ink' : ''
                          }
                        >
                          None
                        </span>
                        {!input.value && (
                          <Check className="ml-auto h-4 w-4 text-ink" />
                        )}
                      </CommandItem>
                      {visiblePublications?.map(
                        (publication: IItem<any>, index: number) => {
                          const publicationId =
                            publication.seedUid || publication.seedLocalId
                          const name =
                            (publication as { name?: string }).name ||
                            UNNAMED.Publication
                          const isSelected = storedPublicationIs(input.value, publication)

                          return (
                            <CommandItem
                              key={
                                publication.seedUid ||
                                publication.seedLocalId ||
                                index
                              }
                              value={publicationId}
                              onSelect={() =>
                                selectPublication(publication, input)
                              }
                              keywords={[
                                name,
                                publication.seedUid || '',
                                publication.seedLocalId || '',
                              ].filter(Boolean)}
                            >
                              <div className="flex flex-1 min-w-0 items-center">
                                <PublicationLogoThumbnail
                                  seedLocalId={publication.seedLocalId || ''}
                                  seedUid={publication.seedUid}
                                  accent={(publication as { accent?: unknown }).accent}
                                  label={name}
                                />
                                <span
                                  className={
                                    isSelected
                                      ? 'ml-3 truncate font-semibold'
                                      : 'ml-3 truncate'
                                  }
                                >
                                  {name}
                                </span>
                              </div>
                              {isSelected && (
                                <Check className="ml-auto h-4 w-4 text-ink" />
                              )}
                            </CommandItem>
                          )
                        },
                      )}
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
            {selectedPublication && (
              <button
                type="button"
                onClick={() => void savePublication(null, input)}
                className="mt-2 flex w-fit items-center gap-1.5 text-[12.5px] text-ink-3 hover:text-ink"
                aria-label="Remove from publication"
              >
                <X className="h-4 w-4" />
                Remove from publication
              </button>
            )}
          </div>
        )
      }}
    </Field>
  )
}

export default SelectPublication
