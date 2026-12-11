import type { FC, ReactNode } from 'react'
import type { FieldMapping, SourceNode } from '@seedprotocol/mapping'
import {
  FieldMapper,
  type FieldMapperLookupRow,
  type FieldMapperRow,
} from '@seedprotocol/mapping/react'
import SectionLabel from '~/components/imprint/SectionLabel'
import MapSelect, { MapSourcesContext } from '~/components/Feed/MapSelect'
import { POST_FEED_MAP_TARGETS } from '~/helpers/postFeedMapTargets'

const STEP_COMPONENTS = { Select: MapSelect }

type Props = {
  /** The sample's origins; resolved wells are reached through a row's transform (0116). */
  sources: SourceNode[]
  mappings: FieldMapping[]
  onChange: (next: FieldMapping[]) => void
  onAutoMap: () => FieldMapping[]
  /** A row's Preview. Setup leaves it out: the post beside the map is the preview (0298). */
  renderRowAccessory?: (row: FieldMapperRow) => ReactNode
  renderRowExpansion: (row: FieldMapperRow) => ReactNode
  renderLookup: (row: FieldMapperLookupRow) => ReactNode
  /** The file preview, the commit row and the status line, under the map. */
  children?: ReactNode
  /**
   * In Setup's Shape the post step (0298): the step names the section, so there is no label or
   * intro, the toolbar's filter is a quiet text toggle, the dropdowns are `MapSelect`, and the
   * columns are fixed.
   */
  inStep?: boolean
}

/**
 * Map (0114, 0139): FieldMapper's property rows over the sample. Preview, derive and assemble
 * are the host's, through the row slots (0125–0127); the authors row is `renderLookup` (0183).
 */
const MapSection: FC<Props> = ({
  sources,
  mappings,
  onChange,
  onAutoMap,
  renderRowAccessory,
  renderRowExpansion,
  renderLookup,
  children,
  inStep = false,
}) => (
  <section>
    {inStep ? null : (
      <>
        <SectionLabel>How each post is filled in</SectionLabel>
        <p className="mb-3 text-[12.5px] text-ink-3">
          Choose a source for each property. Extract, file, from title, and assemble
          are transforms on that row. Publication is the one above.
        </p>
      </>
    )}
    <MapSourcesContext.Provider value={sources}>
      <div className="min-w-0">
        <FieldMapper
          layout="rows"
          rowKey="property"
          theme="none"
          className={inStep ? 'imprint-mapper imprint-mapper--step' : 'imprint-mapper'}
          classNames={{
            toolbar: 'imprint-mapper__toolbar',
            row: 'imprint-mapper__row',
            rowAccessory: 'imprint-mapper__row-accessory',
            rowExpansion: 'imprint-mapper__row-expansion',
          }}
          sources={sources}
          targets={POST_FEED_MAP_TARGETS}
          mappings={mappings}
          onChange={onChange}
          onAutoMap={onAutoMap}
          slots={{
            autoMap: true,
            filter: true,
            inspector: true,
            preview: 'row',
            lookups: 'row',
          }}
          transformOptions={(row, defaults) => {
            if (row.target?.name !== 'slug') return defaults
            return [
              ...defaults.filter((option) => option.value !== 'derive'),
              {
                value: 'derive',
                label: 'from title',
                disabled: !row.mapping?.sourceId,
              },
            ]
          }}
          renderRowAccessory={renderRowAccessory}
          renderRowExpansion={renderRowExpansion}
          renderLookup={renderLookup}
          defaultRows="requiredAndMapped"
          components={inStep ? STEP_COMPONENTS : undefined}
        />
      </div>
    </MapSourcesContext.Provider>
    {children}
  </section>
)

export default MapSection
