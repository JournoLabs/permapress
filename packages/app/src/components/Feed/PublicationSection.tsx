import type { FC } from 'react'
import { Link } from 'react-router'
import { Check, ChevronDown } from 'lucide-react'
import { UNNAMED, resolveAccent } from '@permapress/imprint'
import { Button, inkVerbClass } from '~/components/ui/button'
import { Mark, Seal } from '~/components/imprint'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '~/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import SectionLabel from '~/components/imprint/SectionLabel'
import type { usePublicationChoice } from '~/hooks/usePublicationChoice'
import { OWNER_CREATES_RECORDS } from '~/support/supportCopy'

type Props = {
  choice: ReturnType<typeof usePublicationChoice>
  busy: boolean
  /** Support mode lists the owner's publications and creates none (0219). */
  supportActive: boolean
  recordsError: string | null | undefined
  /** In Setup (0298) the step's heading names the section, so the section draws no label. */
  inStep?: boolean
}

/** Publication (0139): pick one you own, or name a new one; a name is enough to map. */
const PublicationSection: FC<Props> = ({
  choice: {
    publicationRows,
    pubsLoading,
    publicationSeedUid,
    publicationLocalId,
    selectedPublication,
    createdName,
    namingPublication,
    setNamingPublication,
    newPublicationName,
    setNewPublicationName,
    pickerOpen,
    setPickerOpen,
    isCreating,
    hasPublication,
    showNaming,
    displayName,
    accent: selectedAccent,
    selectPublication,
    handleCreatePublication,
  },
  busy,
  supportActive,
  recordsError,
  inStep = false,
}) => {
  const selectedName = displayName || UNNAMED.Publication
  const publicationIsDraft = Boolean(hasPublication && !publicationSeedUid)
  return (
    <section>
      {inStep ? null : <SectionLabel>Publication</SectionLabel>}
      {pubsLoading ? (
        <p className="text-[12.5px] text-ink-3">Loading publications…</p>
      ) : supportActive && publicationRows.length === 0 ? (
        <p className="text-[12.5px] text-ink-3">
          {recordsError
            ? `Couldn’t read the owner’s publications: ${recordsError}`
            : `The owner has no publications. ${OWNER_CREATES_RECORDS}`}
        </p>
      ) : showNaming ? (
        <div className="max-w-xl">
          {publicationRows.length === 0 ? (
            <p className="mb-3 text-[12.5px] leading-snug text-ink-3">
              A feed publishes into a publication you own. A name is enough.
            </p>
          ) : null}
          <label className="mb-1.75 block text-[12.5px] font-semibold text-ink-3" htmlFor="feed-pub-name">
            Name
          </label>
          <input
            id="feed-pub-name"
            className="imprint-field"
            value={newPublicationName}
            onChange={(e) => setNewPublicationName(e.target.value)}
            placeholder="The Ledger"
            disabled={busy || isCreating}
            autoFocus={namingPublication || publicationRows.length === 0}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void handleCreatePublication()
              }
            }}
          />
          <p className="mt-1.75 text-[12.5px] text-ink-3">
            You can add a mark and a description later.
          </p>
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant={publicationRows.length === 0 ? 'default' : 'outline'}
              disabled={busy || isCreating || !newPublicationName.trim()}
              onClick={() => void handleCreatePublication()}
              size="verb"
            >
              {isCreating ? 'Creating…' : 'Create'}
            </Button>
            {publicationRows.length > 0 ? (
              <Button
                type="button"
                variant="outline"
                disabled={busy || isCreating}
                onClick={() => {
                  setNamingPublication(false)
                  setNewPublicationName('')
                }}
              >
                Cancel
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex max-w-xl flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  role="combobox"
                  aria-expanded={pickerOpen}
                  aria-label="Select publication"
                  className="imprint-field"
                  disabled={busy || isCreating}
                >
                  <span className={selectedPublication || createdName ? 'truncate' : 'truncate text-ink-3'}>
                    {selectedPublication || createdName ? (
                      <span className="flex items-center gap-2">
                        <Mark kind="pub" size={20} title={selectedName} accent={selectedAccent} />
                        {selectedName}
                        {publicationSeedUid ? <Seal size={15} /> : null}
                      </span>
                    ) : (
                      'Select a publication…'
                    )}
                  </span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-ink-3" />
                </button>
              </PopoverTrigger>
              <PopoverContent
                className="w-[var(--radix-popover-trigger-width)] p-0 shadow-none"
                align="start"
              >
                <Command>
                  <CommandInput placeholder="Search publications…" />
                  <CommandList>
                    <CommandEmpty>No publications found.</CommandEmpty>
                    <CommandGroup>
                      {publicationRows.map((p, index) => {
                        const id = p.seedUid || p.seedLocalId || String(index)
                        const name = p.name?.trim() || UNNAMED.Publication
                        const isSelected =
                          (Boolean(p.seedUid) && p.seedUid === publicationSeedUid) ||
                          (Boolean(p.seedLocalId) && p.seedLocalId === publicationLocalId)
                        return (
                          <CommandItem
                            key={id}
                            value={id}
                            keywords={[name, p.seedUid || '', p.seedLocalId || '']}
                            onSelect={() => selectPublication(p)}
                          >
                            <Mark
                              kind="pub"
                              size={20}
                              title={name}
                              accent={resolveAccent('publication', {
                                seedUid: p.seedUid,
                                seedLocalId: p.seedLocalId,
                                accent: (p as { accent?: unknown }).accent,
                              })}
                              className="mr-2 shrink-0"
                            />
                            <span className={isSelected ? 'truncate font-semibold' : 'truncate'}>
                              {name}
                            </span>
                            {isSelected ? <Check className="ml-auto h-4 w-4 text-ink" /> : null}
                          </CommandItem>
                        )
                      })}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
          {supportActive ? null : (
            <Button
              type="button"
              variant="outline"
              disabled={busy || isCreating}
              onClick={() => {
                setNamingPublication(true)
                setNewPublicationName('')
              }}
            >
              New publication
            </Button>
          )}
        </div>
      )}
      {publicationIsDraft ? (
        <p className="mt-2 text-[12.5px] text-ink-3">Draft. A name is enough to map.</p>
      ) : null}
      {publicationSeedUid ? (
        <p className="mt-2 text-[12.5px] text-ink-3">
          <Link
            to={`/publications/${encodeURIComponent(publicationSeedUid)}`}
            className={inkVerbClass}
          >
            Open {selectedName}
          </Link>
        </p>
      ) : null}
    </section>
  )
}

export default PublicationSection
