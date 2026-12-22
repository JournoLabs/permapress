import { FC } from 'react'
import { useItemProperty } from '@seedprotocol/react'
import { canonicalHomeOf, type CanonicalHome } from '@permapress/imprint'
import Toggle from '~/components/Form/Toggle'
import { usePropertyWrite } from '~/hooks/usePropertyWrite'

type Props = {
  value: CanonicalHome
  /** The site the posts came from, e.g. `example.com`; null where no one site is known. */
  siteLabel: string | null
  /** The title's name, as its pages print it. */
  titleName: string
  onChange: (next: CanonicalHome) => void
  disabled?: boolean
  /** The closing fact: when the choice takes effect. */
  when?: string
}

/** What each side tells search engines, in the author's terms (P12). */
export function canonicalHomeFact(value: CanonicalHome, siteLabel: string | null, titleName: string): string {
  const site = siteLabel ?? 'the original site'
  if (value === 'source') {
    return `${siteLabel ?? 'The original site'} stays home: each post's page on PermaPress tells search engines the original on ${site} is the main copy. Readers who search find your site; PermaPress keeps the permanent record. Posts with no original page keep ${titleName} as home.`
  }
  return `${titleName} is home: search engines are told the PermaPress page is the main copy. Use this if you're moving off ${site}, and point your old addresses here.`
}

/**
 * Home for a title's posts (P12): 0298's two-position switch, *{site} stays home | {title} is
 * home*, and what the chosen side means. The choice is the title's attested `canonicalHome`.
 */
const CanonicalHomeField: FC<Props> = ({ value, siteLabel, titleName, onChange, disabled, when }) => (
  <div>
    <p className="text-[13px] font-semibold text-ink">Home for these posts</p>
    <div className="mt-2">
      <Toggle<CanonicalHome>
        label="Home for these posts"
        value={value}
        disabled={disabled}
        onChange={onChange}
        options={[
          { value: 'source', label: `${siteLabel ?? 'The original site'} stays home` },
          { value: 'publication', label: `${titleName} is home` },
        ]}
      />
    </div>
    <p className="mt-2 max-w-[60ch] text-[13px] leading-relaxed text-ink-2">
      {canonicalHomeFact(value, siteLabel, titleName)}
    </p>
    <p className="mt-1 max-w-[60ch] text-[13px] leading-relaxed text-ink-3">
      {when ?? 'You can change this later. Pages follow within a few minutes of the change.'}
    </p>
  </div>
)

export default CanonicalHomeField

type ManageProps = {
  seedLocalId: string
  seedUid?: string
}

/**
 * The manage page's copy: saved like `EarlierVersionsField`, an attested property that takes
 * effect at the title's next Publish.
 */
export const PublicationCanonicalHomeField: FC<ManageProps> = ({ seedLocalId, seedUid }) => {
  const { property: nameProperty } = useItemProperty({ propertyName: 'name', seedLocalId, seedUid })
  const named = typeof nameProperty?.value === 'string' ? nameProperty.value.trim() : ''
  const titleName = named || 'This publication'
  const { property, write, saveError } = usePropertyWrite({
    modelName: 'Publication',
    propertyName: 'canonicalHome',
    seedLocalId,
    seedUid,
  })
  const value = canonicalHomeOf({ canonicalHome: property?.value })
  return (
    <div>
      <CanonicalHomeField
        value={value}
        siteLabel={null}
        titleName={titleName}
        onChange={(next) => void write(next)}
        when="Takes effect when you publish the title. Pages follow within a few minutes."
      />
      {saveError ? <p className="mt-1 text-[13px] text-ink">{saveError}</p> : null}
    </div>
  )
}
