import { useState, type CSSProperties, type FC, type ReactNode } from 'react'
import {
  coverFocalStyle,
  parseCoverFocal,
  sealedBannerStyle,
  sealedCoverFocal,
  type BandKind,
  type SeedRef,
} from '@permapress/imprint'
import { cn } from '../cn'
import EmptyBand from './EmptyBand'
import Mark from './Mark'

export type HeadBandProps = {
  kind: BandKind
  seed: SeedRef
  accent: string
  /** The sealed cover's public URL. */
  coverUrl: string | null
  /** The authoring app's local cover, drawn instead of the public one until Publish. */
  coverNode?: ReactNode
  /** Manage only (0214): sits inside the band and places itself. */
  bandTools?: ReactNode
}

/**
 * A head's band (0203, 0212): the cover at its sealed focal point and scale (0072, 0279), or the
 * band drawn from the seed in the accent. The local cover's `<img>` takes the point through
 * variables, so the authoring app's image and the public one show the same part of the photograph.
 * A public cover that can't load gives way to the drawn band, as with no cover (0212): through
 * `onError` where React runs, and on a static page through the page's own script, which draws the
 * band kept in the `<template>` after the image (`PublicLayout` in `apps/reader`).
 */
export const HeadBand: FC<HeadBandProps> = ({ kind, seed, accent, coverUrl, coverNode, bandTools }) => {
  const focal = coverFocalStyle(parseCoverFocal(sealedCoverFocal(seed.data)))
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const publicCover = coverUrl && coverUrl !== failedUrl ? coverUrl : null
  const drawnBand = (
    <EmptyBand kind={kind} seedUid={seed.seedUid} accent={accent} bannerStyle={sealedBannerStyle(seed.data)} />
  )
  const vars = { '--cover-at': focal.objectPosition, '--cover-scale': focal.transform ?? 'none' } as CSSProperties
  return (
    <div
      data-head-band=""
      className={cn(
        'relative h-[100px] w-full overflow-hidden sm:h-[120px] md:h-[160px]',
        (coverNode || publicCover) && 'bg-wash',
      )}
    >
      {coverNode ? (
        <span
          className="absolute inset-0 *:h-full *:w-full *:object-cover *:[object-position:var(--cover-at)] *:[transform-origin:var(--cover-at)] *:[transform:var(--cover-scale)]"
          style={vars}
        >
          {coverNode}
        </span>
      ) : publicCover ? (
        <>
          <img
            src={publicCover}
            alt=""
            className="absolute inset-0 h-full w-full"
            style={focal}
            data-cover=""
            onError={() => setFailedUrl(publicCover)}
          />
          <template>{drawnBand}</template>
        </>
      ) : (
        drawnBand
      )}
      {bandTools}
    </div>
  )
}

export type HeadMarkRowProps = {
  /** A title's square mark, or an identity's or portfolio's circle (principle 03). */
  kind: 'pub' | 'identity'
  /** Side in px. The mark overlaps the band by half (0037). */
  size: number
  /** The name the mark's letter or initials come from. */
  label: string
  accent: string
  imageUrl: string | null
  /** The authoring app's local image, drawn in the mark's shape instead of `imageUrl`. */
  node?: ReactNode
  /**
   * `markTool` sits over the mark (manage only, 0214). `actions` sits at the right of the row: manage's
   * actions, or a portfolio's History (0317).
   */
  markTool?: ReactNode
  actions?: ReactNode
}

/** The row under a head's band: the mark, and its actions 12px below the band. */
export const HeadMarkRow: FC<HeadMarkRowProps> = ({
  kind,
  size,
  label,
  accent,
  imageUrl,
  node,
  markTool,
  actions,
}) => {
  const round = kind === 'identity'
  return (
    <div className="relative flex items-end gap-4" style={{ marginTop: -size / 2 }}>
      <span className="relative flex shrink-0">
        {node ? (
          <span
            className={cn(
              'block overflow-hidden shadow-[0_0_0_4px_var(--paper)] *:h-full *:w-full *:object-cover',
              round && 'rounded-full bg-wash',
            )}
            style={{ width: size, height: size, borderRadius: round ? undefined : size / 4 }}
          >
            {node}
          </span>
        ) : (
          <Mark
            kind={kind}
            title={label}
            name={label}
            accent={accent}
            imageUrl={imageUrl}
            size={size}
            className="shadow-[0_0_0_4px_var(--paper)]"
          />
        )}
        {markTool}
      </span>
      {actions ? (
        <div className="ml-auto self-start" style={{ marginTop: size / 2 + 12 }}>
          {actions}
        </div>
      ) : null}
    </div>
  )
}
