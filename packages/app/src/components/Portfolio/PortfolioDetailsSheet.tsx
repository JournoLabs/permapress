import { FC, useEffect, useMemo, useRef } from 'react'
import { Form } from 'react-final-form'
import type { IItem } from '@seedprotocol/sdk'
import { useItemProperty } from '@seedprotocol/react'
import { PORTFOLIO_DATES } from '@permapress/imprint'
import EarlierVersionsField from '~/components/Form/EarlierVersionsField'
import FormField from '~/components/Form/FormField'
import NameFields from '~/components/Form/NameFields'
import { SheetHeader } from '~/components/Portfolio/PortfolioItemSheet'

const DATES_OPTIONS = [
  { value: 'both', label: 'Published and updated' },
  { value: 'published', label: 'Published only' },
  { value: 'none', label: 'None' },
] satisfies { value: (typeof PORTFOLIO_DATES)[number]; label: string }[]

/**
 * Which dates the public head prints under the name (0278). An attested property, saved like any
 * field and in effect from the next Publish, as Earlier versions is.
 */
const PortfolioDatesField: FC<{ seedLocalId: string; seedUid?: string }> = ({ seedLocalId, seedUid }) => {
  const { property } = useItemProperty({ propertyName: 'dates', seedLocalId, seedUid })
  const stored = typeof property?.value === 'string' ? property.value : ''
  const initialValues = useMemo(
    () => ({ dates: DATES_OPTIONS.some((o) => o.value === stored) ? stored : 'both' }),
    [stored],
  )
  return (
    <Form initialValues={initialValues} onSubmit={() => {}} keepDirtyOnReinitialize>
      {() => (
        <FormField
          modelName="Portfolio"
          propertyName="dates"
          seedLocalId={seedLocalId}
          seedUid={seedUid}
          fieldName="dates"
          label="Dates under the name"
          inputType="select"
          options={DATES_OPTIONS}
          subtext="With None, the line under the description reads The record. Either way it opens the record, with every date in it. Takes effect when you publish."
        />
      )}
    </Form>
  )
}

/** The fields' ids, so Details can open with one focused (0208, 0214). */
const FIELD_IDS = { name: 'portfolio-name', description: 'portfolio-description', slug: 'portfolio-slug' }

type Props = {
  /** The id of the sheet's title, which labels the frame. */
  titleId: string
  portfolio: IItem<any>
  /** Open with a field focused: Name (*Add a name*, or the head's name), or Description. */
  focus?: 'name' | 'description'
  onClose: () => void
}

/**
 * The portfolio's own fields as a named guest, in the item sheet's frame (0208, on 0202's). Selecting
 * a row replaces this with that item. × or Escape closes. Fields apply as they are typed. The sheet
 * has no image fields: they are on the head.
 */
const PortfolioDetailsSheet: FC<Props> = ({ titleId, portfolio, focus, onClose }) => {
  const ref = useRef<HTMLDivElement>(null)

  // The form mounts with the sheet; wait a frame for the field.
  useEffect(() => {
    if (!focus) return
    const id = focus === 'name' ? FIELD_IDS.name : FIELD_IDS.description
    const frame = requestAnimationFrame(() => {
      ref.current?.querySelector<HTMLElement>(`#${id}`)?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [focus])

  return (
    <div ref={ref}>
      <SheetHeader onClose={onClose}>
        <h2 id={titleId} className="m-0 font-sans text-[12.5px] font-normal text-ink-3">
          This portfolio
        </h2>
      </SheetHeader>
      <NameFields model="Portfolio" item={portfolio} fieldIds={FIELD_IDS} gridClassName="grid gap-3" />
      <h3 className="mb-1 mt-7 flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[.06em] text-ink-3 after:flex-1 after:border-t after:border-rule after:content-['']">
        On the public page
      </h3>
      <div className="grid gap-3">
        <EarlierVersionsField model="Portfolio" seedLocalId={portfolio.seedLocalId} seedUid={portfolio.seedUid} />
        <PortfolioDatesField seedLocalId={portfolio.seedLocalId} seedUid={portfolio.seedUid} />
      </div>
    </div>
  )
}

export default PortfolioDetailsSheet
