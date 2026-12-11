import { Children, createContext, isValidElement, useContext, useState, type FC, type ReactNode } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import type { SourceNode } from '@seedprotocol/mapping'
import type { FieldMapperSelectProps } from '@seedprotocol/mapping/react'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '~/components/ui/command'

/** The sample's sources, so an option can be named by its field and shown with its value apart. */
export const MapSourcesContext = createContext<SourceNode[]>([])

type OptionProps = { value?: string; disabled?: boolean; children?: ReactNode }

type Option = {
  value: string
  name: string
  sample: string
  disabled: boolean
}

/** Past this many options the menu gets a search field. */
const FIND_PAST = 8

function textOf(node: ReactNode): string {
  return Children.toArray(node)
    .map((child) => (typeof child === 'string' || typeof child === 'number' ? String(child) : ''))
    .join('')
}

/**
 * FieldMapper hands its select `<option>` children. A source option is named by its field
 * (`title`, `enclosure[0]`) with the sample value kept apart; anything else keeps its text.
 */
export function mapSelectOptions(children: ReactNode, sources: SourceNode[]): Option[] {
  return Children.toArray(children).flatMap((child) => {
    if (!isValidElement<OptionProps>(child) || child.type !== 'option') return []
    const value = String(child.props.value ?? '')
    const source = value ? sources.find((s) => s.id === value) : undefined
    return [
      {
        value,
        name: source
          ? source.subtitle
            ? `${source.label} · ${source.subtitle}`
            : source.label
          : textOf(child.props.children),
        sample: source?.value?.replace(/\s+/g, ' ').trim() ?? '',
        disabled: Boolean(child.props.disabled),
      },
    ]
  })
}

/**
 * The map's dropdown in Setup (0298), in place of the native select: the closed control names the
 * field only, since the row prints the sample under it; the menu shows each field with its sample
 * value on a quieter line.
 */
const MapSelect: FC<FieldMapperSelectProps> = ({
  className,
  value,
  onChange,
  children,
  disabled,
  'aria-label': label,
}) => {
  const sources = useContext(MapSourcesContext)
  const [open, setOpen] = useState(false)
  const options = mapSelectOptions(children, sources)
  const chosen = options.find((option) => option.value === value)
  const placeholder = !value || !chosen

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-label={label}
          disabled={disabled}
          className={`imprint-map-select ${className ?? ''}`}
          data-placeholder={placeholder || undefined}
        >
          <span className="min-w-0 flex-1 truncate">{chosen?.name ?? options[0]?.name ?? ''}</span>
          <ChevronDown className="size-4 shrink-0 text-ink-3" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[max(var(--radix-popover-trigger-width),18rem)] max-w-[26rem] p-0 shadow-none"
        align="start"
      >
        <Command>
          {options.length > FIND_PAST ? <CommandInput placeholder="Find a field" /> : null}
          <CommandList>
            <CommandEmpty>No field matches.</CommandEmpty>
            {options.map((option) => (
              <CommandItem
                key={option.value || '(none)'}
                value={option.value || '(none)'}
                keywords={[option.name, option.sample]}
                disabled={option.disabled}
                onSelect={() => {
                  onChange(option.value)
                  setOpen(false)
                }}
                className="items-start"
              >
                <span className="min-w-0 flex-1">
                  <span
                    className={`block truncate text-[13px] ${option.value ? 'font-semibold text-ink' : 'text-ink-3'}`}
                  >
                    {option.name}
                  </span>
                  {option.sample ? (
                    <span className="block truncate text-[12px] text-ink-3">{option.sample}</span>
                  ) : null}
                </span>
                {option.value === value && option.value ? (
                  <Check className="ml-2 mt-0.5 size-4 shrink-0 text-ink" />
                ) : null}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

export default MapSelect
