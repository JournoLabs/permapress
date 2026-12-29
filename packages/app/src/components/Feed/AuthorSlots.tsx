import { type FC, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { lookupKey } from '@seedprotocol/mapping'
import { Button } from '~/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '~/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import { Seal } from '~/components/imprint'
import { IdentityAvatar } from '~/components/Identity/IdentityAvatar'
import { bylineOf, namedParts } from '~/helpers/feedMapLookup'
import { identityForRef, type OwnedIdentity, type StandInKeeper } from '~/hooks/useOwnedIdentityRows'

/** The line under **New kept byline** (0246). */
export const keptByLine = (keeper: StandInKeeper, name: string) =>
  `Kept by ${keeper.name} until ${name} claims it with an identity of their own.`

/** In place of **New kept byline** while the map has no publication (0246). */
export const NO_KEEPER_FACT = 'Choose a publication to keep a byline. A publication keeps it.'

export const quietButton = 'text-[12.5px] font-semibold text-ink-3 hover:text-ink disabled:opacity-50'

type PickerProps = {
  /** The string, as the feed prints it. */
  value: string
  assigned?: OwnedIdentity
  /** A ref with no identity on this device yet (a draft made elsewhere). */
  assignedRef?: string
  identities: OwnedIdentity[]
  suggestion?: OwnedIdentity
  disabled?: boolean
  onAssign: (identity: OwnedIdentity) => void
  /** Absent in support mode: the owner creates identities (0219). */
  onCreate?: () => void
  /** The name **New identity** or **New kept byline** uses. The string, or this person's part of a joint one. */
  createName?: string
  /**
   * Who keeps a new stand-in, null until there is a publication (0246). Absent while stand-ins are
   * off: the picker makes an identity instead.
   */
  keeper?: StandInKeeper | null
  onClear?: () => void
  /** One more person on this name (0244). */
  onAnother?: () => void
  onMoveFirst?: () => void
  /** Take this person off a name that credits several. */
  onRemove?: () => void
  /** The accessible name, when this picker is one of several on a name. */
  label?: string
}

/**
 * Who one author string is (0183): identities you own, *Looks like* first when there is a
 * resemblance, then New identity or New stand-in named for the string. A hairline on `--field`, never a well.
 * On a name that credits several people, it also moves and removes this one (0244).
 */
export const AuthorPicker: FC<PickerProps> = ({
  value,
  assigned,
  assignedRef,
  identities,
  suggestion,
  disabled,
  onAssign,
  onCreate,
  createName = value,
  keeper,
  onClear,
  onAnother,
  onMoveFirst,
  onRemove,
  label,
}) => {
  const [open, setOpen] = useState(false)
  const exists = identities.some((identity) => lookupKey(identity.name) === lookupKey(createName))
  const rest = identities.filter((identity) => identity.ref !== suggestion?.ref)
  const option = (identity: OwnedIdentity) => (
    <CommandItem
      key={identity.ref}
      value={identity.ref}
      keywords={[identity.name]}
      onSelect={() => {
        setOpen(false)
        onAssign(identity)
      }}
    >
      <IdentityAvatar identityId={identity.seedLocalId || identity.seedUid} width={20} height={20} />
      <span className="ml-2 truncate">{identity.name}</span>
      {identity.published ? (
        <Seal size={15} className="ml-1.5 shrink-0" />
      ) : (
        <span className="ml-2 text-[12.5px] text-ink-3">Draft</span>
      )}
      {assigned?.ref === identity.ref ? <Check className="ml-auto h-4 w-4 text-ink" /> : null}
    </CommandItem>
  )
  const menuAction = (text: string, run: () => void) => (
    <button
      type="button"
      className="w-full px-3 py-2 text-left text-[12.5px] text-ink-3 hover:bg-wash hover:text-ink"
      onClick={() => {
        setOpen(false)
        run()
      }}
    >
      {text}
    </button>
  )
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-label={label ?? `Who is ${value}`}
          className="imprint-field"
          disabled={disabled}
        >
          {assigned ? (
            <span className="flex min-w-0 items-center gap-2">
              <IdentityAvatar
                identityId={assigned.seedLocalId || assigned.seedUid}
                width={20}
                height={20}
              />
              <span className="truncate">{assigned.name}</span>
              {assigned.published ? (
                <Seal size={15} className="shrink-0" />
              ) : (
                <span className="text-[12.5px] text-ink-3">Draft</span>
              )}
            </span>
          ) : assignedRef ? (
            <span className="truncate text-ink-3">An identity on another device</span>
          ) : (
            <span className="truncate text-ink-3">Not assigned</span>
          )}
          <ChevronDown className="h-4 w-4 shrink-0 text-ink-3" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-[16rem] p-0 shadow-none" align="start">
        <Command>
          {identities.length > 6 ? <CommandInput placeholder="Search identities" /> : null}
          <CommandList>
            <CommandEmpty>No identity matches.</CommandEmpty>
            {suggestion ? (
              <CommandGroup heading="Looks like">{option(suggestion)}</CommandGroup>
            ) : null}
            <CommandGroup heading={suggestion ? 'Your identities' : undefined}>
              {rest.map(option)}
            </CommandGroup>
          </CommandList>
          {exists ? null : !onCreate ? (
            <p className="border-t border-rule px-3 py-2.5 text-[12.5px] text-ink-3">
              The owner creates publications and identities.
            </p>
          ) : keeper === null ? (
            <p className="border-t border-rule px-3 py-2.5 text-[12.5px] text-ink-3">{NO_KEEPER_FACT}</p>
          ) : (
            <button
              type="button"
              className="block w-full border-t border-rule px-3 py-2.5 text-left hover:bg-wash"
              onClick={() => {
                setOpen(false)
                onCreate()
              }}
            >
              <span className="flex items-baseline justify-between gap-3 text-[13.5px] font-bold text-ink">
                <span className="truncate">
                  New {keeper ? 'kept byline' : 'identity'} “{createName}”
                </span>
                <span className="text-[12px] font-medium text-ink-3">Draft</span>
              </span>
              {keeper ? (
                <span className="mt-0.5 block text-[12px] text-ink-3">{keptByLine(keeper, createName)}</span>
              ) : null}
            </button>
          )}
          {onAnother || onMoveFirst || onRemove || (onClear && (assigned || assignedRef)) ? (
            <div className="border-t border-rule">
              {onAnother ? menuAction('And another person…', onAnother) : null}
              {onMoveFirst ? menuAction('Move first', onMoveFirst) : null}
              {onRemove ? menuAction('Remove from this name', onRemove) : null}
              {!onRemove && onClear && (assigned || assignedRef)
                ? menuAction('Not assigned', onClear)
                : null}
            </div>
          ) : null}
        </Command>
      </PopoverContent>
    </Popover>
  )
}

const sameRefs = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((ref, i) => ref === b[i])

type SlotsProps = {
  /** The string, as the feed prints it. */
  value: string
  refs: string[]
  identities: OwnedIdentity[]
  /** 0183's one-person suggestion, for a name with nobody on it yet. */
  suggestion?: OwnedIdentity
  disabled?: boolean
  /** Picks wait for **Assign**: the name holds items, and a joint name mustn't go half done (0244). */
  staged?: boolean
  onChange: (refs: string[]) => void
  /** Absent in support mode. Makes a draft identity or stand-in with this name and returns its ref. */
  onCreate?: (name: string) => Promise<string | undefined>
  /**
   * Who keeps a new stand-in, null until there is a publication (0246). Absent while stand-ins are
   * off: the picker makes an identity instead.
   */
  keeper?: StandInKeeper | null
  /** The row already offers who these people look like, so the staged hint stays quiet. */
  suggested?: boolean
}

/**
 * The people one name credits, in byline order (0244): a picker each, *and* between them, and
 * the byline the post will print once there are two.
 */
export const AuthorSlots: FC<SlotsProps> = ({
  value,
  refs,
  identities,
  suggestion,
  disabled,
  staged,
  onChange,
  onCreate,
  keeper,
  suggested,
}) => {
  const [pending, setPending] = useState<string[] | null>(null)
  const [extra, setExtra] = useState(false)
  const list = staged ? (pending ?? refs) : refs
  const parts = namedParts(value)
  const commit = (next: string[]) => {
    setExtra(false)
    if (staged) setPending(sameRefs(next, refs) ? null : next)
    else onChange(next)
  }
  // Picking someone already on the name moves them to this place.
  const put = (k: number, ref: string) => {
    if (k >= list.length) return commit(list.includes(ref) ? list : [...list, ref])
    const next = [...list]
    next[k] = ref
    commit(next.filter((other, i) => other !== ref || i === k))
  }
  const slots = list.length === 0 || extra ? [...list, ''] : list
  const names = list.map((ref) => identityForRef(identities, ref)?.name ?? 'an identity on another device')
  return (
    <div className="min-w-0">
      <div className="space-y-1.5">
        {slots.map((ref, k) => {
          const filled = k < list.length
          return (
            <div key={ref || `new-${k}`} className="flex items-center gap-2">
              {k > 0 ? <span className="w-7 shrink-0 text-[12.5px] text-ink-3">and</span> : null}
              <div className="min-w-0 flex-1">
                <AuthorPicker
                  value={value}
                  label={k === 0 && slots.length === 1 ? undefined : `Person ${k + 1} for ${value}`}
                  assigned={filled ? identityForRef(identities, ref) : undefined}
                  assignedRef={filled ? ref : undefined}
                  identities={identities}
                  suggestion={list.length === 0 ? suggestion : undefined}
                  disabled={disabled}
                  createName={parts.length > 1 && parts[k] ? parts[k] : value}
                  keeper={keeper}
                  onAssign={(identity) => put(k, identity.ref)}
                  onCreate={
                    onCreate
                      ? () =>
                          void onCreate(parts.length > 1 && parts[k] ? parts[k]! : value).then(
                            (made) => made && put(k, made),
                          )
                      : undefined
                  }
                  onClear={list.length <= 1 ? () => commit([]) : undefined}
                  onAnother={filled && k === list.length - 1 && !extra ? () => setExtra(true) : undefined}
                  onMoveFirst={filled && k > 0 ? () => commit([ref, ...list.filter((r) => r !== ref)]) : undefined}
                  onRemove={
                    list.length > 1 && filled
                      ? () => commit(list.filter((r) => r !== ref))
                      : !filled && k > 0
                        ? () => setExtra(false)
                        : undefined
                  }
                />
              </div>
            </div>
          )
        })}
      </div>
      {list.length >= 2 ? (
        <p className="mt-1 text-[12px] text-ink-3">
          Byline: <span className="text-ink">{bylineOf(names)}</span>
          {list.length === 2 ? (
            <>
              {' · '}
              <button
                type="button"
                className={quietButton}
                disabled={disabled}
                onClick={() => commit([list[1]!, list[0]!])}
              >
                Swap order
              </button>
            </>
          ) : null}
        </p>
      ) : null}
      {!extra && list.length > 0 && (list.length > 1 || staged) ? (
        <button
          type="button"
          className={`mt-1 ${quietButton}`}
          disabled={disabled}
          onClick={() => setExtra(true)}
        >
          and another person
        </button>
      ) : null}
      {staged && pending ? (
        <div className="mt-2 flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || pending.length === 0}
            onClick={() => {
              onChange(pending)
              setPending(null)
            }}
          >
            Assign
          </Button>
          <button type="button" className={quietButton} onClick={() => setPending(null)}>
            Cancel
          </button>
        </div>
      ) : staged && !suggested && list.length === 0 && parts.length > 1 ? (
        <p className="mt-1 text-[12px] text-ink-3">
          Picks wait for <b className="text-ink">Assign</b>, so a name with several people isn’t
          released after the first.
        </p>
      ) : null}
    </div>
  )
}
