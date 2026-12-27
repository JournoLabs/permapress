import type { FC, ReactNode } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import type { SourceNode } from '@seedprotocol/mapping'
import { Button, underlineActionClass } from '~/components/ui/button'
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
import { sampleItemTitle, type ResolveFact } from '~/helpers/feedMapResolve'

type Props = {
  feedUrl: string
  onFeedUrlChange: (value: string) => void
  busy: boolean
  /** A saved feed without Premium is read-only (principle 15, 0222). */
  needsPremium: boolean
  onLoadSample: () => void
  feedItems: SourceNode[][]
  sampleIndex: number
  samplePickerOpen: boolean
  onSamplePickerOpenChange: (open: boolean) => void
  onSelectSample: (index: number) => void
  /** What enrich couldn't tell about the sample's URLs. */
  resolveFacts: ResolveFact[]
  /** The saved pipeline's status while no sample is loaded. */
  children?: ReactNode
  /** In Setup (0298) the step's heading names the section, so the section draws no label. */
  inStep?: boolean
  /** P9: under a loaded feed, the way to the posts older than it, on the Re-publish tab. */
  onRepublishEarlier?: () => void
  /** Under the address: whether the feed's site links back (0345). */
  linkBack?: ReactNode
}

/** Feed (0139): the feed URL, Load sample, and which item is the sample. */
const FeedSection: FC<Props> = ({
  feedUrl,
  onFeedUrlChange,
  busy,
  needsPremium,
  onLoadSample,
  feedItems,
  sampleIndex,
  samplePickerOpen,
  onSamplePickerOpenChange,
  onSelectSample,
  resolveFacts,
  children,
  inStep = false,
  onRepublishEarlier,
  linkBack,
}) => (
  <section>
    {inStep ? null : <SectionLabel>Feed</SectionLabel>}
    <div className="flex max-w-xl flex-col gap-3 sm:flex-row sm:items-end">
      <div className="min-w-0 flex-1">
        <label className="mb-1.75 block text-[12.5px] font-semibold text-ink-3" htmlFor="feed-url">
          Feed URL
        </label>
        <input
          id="feed-url"
          type="url"
          className="imprint-field font-mono text-[13px] tracking-tight"
          placeholder="https://"
          value={feedUrl}
          onChange={(e) => onFeedUrlChange(e.target.value)}
          disabled={busy || needsPremium}
        />
      </div>
      {needsPremium || inStep ? null : (
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={onLoadSample}
        >
          Load sample
        </Button>
      )}
    </div>
    {inStep && !needsPremium && feedUrl.trim() ? (
      // In Setup the sample loads as the address is typed; this loads it again (0298).
      <p className="mt-2 flex flex-wrap items-baseline gap-3 text-[12.5px] text-ink-3" aria-live="polite">
        {busy ? <span>Loading the feed…</span> : null}
        <button type="button" className={underlineActionClass} disabled={busy} onClick={onLoadSample}>
          Reload feed
        </button>
      </p>
    ) : null}
    {linkBack}
    {feedItems.length > 0 ? (
      <div className="mt-3 max-w-xl">
        <label
          className="mb-1.75 block text-[12.5px] font-semibold text-ink-3"
          htmlFor="feed-sample"
        >
          Sample
        </label>
        <Popover open={samplePickerOpen} onOpenChange={onSamplePickerOpenChange}>
          <PopoverTrigger asChild>
            <button
              id="feed-sample"
              type="button"
              role="combobox"
              aria-expanded={samplePickerOpen}
              aria-label="Select sample item"
              className="imprint-field"
              disabled={busy}
            >
              <span className="truncate">
                {sampleItemTitle(feedItems[sampleIndex] ?? [])}
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-ink-3" />
            </button>
          </PopoverTrigger>
          <PopoverContent
            className="w-[var(--radix-popover-trigger-width)] p-0 shadow-none"
            align="start"
          >
            <Command>
              <CommandInput placeholder="Search sample items…" />
              <CommandList>
                <CommandEmpty>No items found.</CommandEmpty>
                <CommandGroup>
                  {feedItems.map((item, index) => {
                    const title = sampleItemTitle(item)
                    return (
                      <CommandItem
                        key={`sample-${index}`}
                        value={`sample-${index}-${title}`}
                        keywords={[title, String(index + 1)]}
                        onSelect={() => onSelectSample(index)}
                      >
                        <span
                          className={
                            index === sampleIndex
                              ? 'truncate font-semibold'
                              : 'truncate'
                          }
                        >
                          {title}
                        </span>
                        {index === sampleIndex ? (
                          <Check className="ml-auto h-4 w-4 text-ink" />
                        ) : null}
                      </CommandItem>
                    )
                  })}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        {feedItems.length > 1 ? (
          <p className="mt-1.75 text-[12.5px] text-ink-3">
            {sampleIndex + 1} of {feedItems.length}
          </p>
        ) : null}
      </div>
    ) : null}
    {resolveFacts.length > 0 ? (
      <ul className="mt-2 m-0 list-none p-0">
        {resolveFacts.map((fact) => (
          <li key={`${fact.kind}-${fact.sourceId ?? fact.message}`} className="text-[12.5px] text-ink-3">
            {fact.message}
          </li>
        ))}
      </ul>
    ) : null}
    {onRepublishEarlier && feedItems.length > 0 ? (
      <p className="mt-2 text-[12.5px] text-ink-3">
        The feed lists its {feedItems.length} newest {feedItems.length === 1 ? 'item' : 'items'}. Anything older isn’t
        in it:{' '}
        <button type="button" className={underlineActionClass} onClick={onRepublishEarlier}>
          re-publish earlier posts
        </button>
        , or bring one in by its URL.
      </p>
    ) : null}
    {children}
  </section>
)

export default FeedSection
