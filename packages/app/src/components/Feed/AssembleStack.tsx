import { type FC } from 'react'
import type { FieldMapping, SourceNode } from '@seedprotocol/mapping'
import {
  assembleStoredHtml,
  bodyHtmlFromSource,
  defaultAssembleBlocks,
  orderedAssembleBlocks,
  slugFact,
  type AssembleBlockId,
} from '~/helpers/feedMapDeriveAssemble'
import { stringProp } from '~/helpers/feedMapSources'

type StackProps = {
  mappings: FieldMapping[]
  sources: SourceNode[]
  bag: Record<string, unknown>
  disabled?: boolean
  onToggleBlock: (id: AssembleBlockId) => void
}

type SlugFactProps = {
  mapping?: FieldMapping
  bag: Record<string, unknown>
}

const BLOCK_META: Record<
  AssembleBlockId,
  { name: string; from: (htmlSourceLabel: string) => string }
> = {
  headline: { name: 'Headline', from: () => 'from title' },
  dek: { name: 'Dek', from: () => 'from summary' },
  byline: { name: 'Byline', from: () => 'author · datePublished' },
  feature: { name: 'Feature', from: () => 'from featureImage' },
  body: {
    name: 'Body',
    from: (htmlSourceLabel) => `from the html source · ${htmlSourceLabel}`,
  },
}

function htmlSourceLabel(mappings: FieldMapping[], sources: SourceNode[]): string {
  const html = mappings.find((mapping) => mapping.propertyName === 'html')
  const origin = html?.sourceId
    ? sources.find((source) => source.id === html.sourceId)
    : undefined
  return origin?.label || 'content:encoded'
}

/** Slug row expansion — the real slugify(title); package preview is ‹derive from title›. */
export const SlugFact: FC<SlugFactProps> = ({ mapping, bag }) => {
  if (!mapping) return null
  const preview = stringProp(bag, 'slug')
  return (
    <p className="imprint-assemble__fact">
      {slugFact(mapping)}
      {preview ? <span className="imprint-assemble__preview"> {preview}</span> : null}
    </p>
  )
}

/**
 * Include-only assemble stack (0127). Mount under the html row via renderRowExpansion.
 * Body is locked; Feature is off until they include it.
 */
const AssembleStack: FC<StackProps> = ({
  mappings,
  sources,
  bag,
  disabled,
  onToggleBlock,
}) => {
  const html = mappings.find((mapping) => mapping.propertyName === 'html')
  const blocks = orderedAssembleBlocks(html?.assemble?.blocks ?? defaultAssembleBlocks(mappings))
  const omitted = assembleStoredHtml({
    bodyHtml: bodyHtmlFromSource(mappings, sources, bag),
    bag,
    mappings,
    sources,
  }).omitted
  const bodyFrom = htmlSourceLabel(mappings, sources)

  return (
    <div className="imprint-assemble">
      <div className="imprint-assemble__stack">
        {(['headline', 'dek', 'byline', 'feature', 'body'] as const).map((id) => {
          const on = blocks.includes(id)
          const locked = id === 'body'
          return (
            <div
              key={id}
              className={on ? 'imprint-assemble__block' : 'imprint-assemble__block is-off'}
            >
              <button
                type="button"
                className={on ? 'imprint-assemble__chk on' : 'imprint-assemble__chk'}
                aria-pressed={on}
                disabled={disabled || locked}
                onClick={() => onToggleBlock(id)}
              />
              <div>
                <div className="imprint-assemble__name">{BLOCK_META[id].name}</div>
                <div className="imprint-assemble__from">{BLOCK_META[id].from(bodyFrom)}</div>
              </div>
            </div>
          )
        })}
        <p className="imprint-assemble__fact">
          We write the HTML for each block.
          {omitted.length ? ` ${omitted.join(' ')}` : ''}
        </p>
      </div>
    </div>
  )
}

export default AssembleStack
