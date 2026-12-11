import React, { FC } from 'react'
import { Link, useLocation, useMatches } from 'react-router'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '~/components/ui/breadcrumb'
import BreadcrumbEntityLabel from '~/components/Breadcrumbs/BreadcrumbEntityLabel'
import {
  PARAM_VALUE_LABELS,
  SEGMENT_LABELS,
  ROOT_LABEL,
  UNLINKED_SEGMENTS,
} from '~/helpers/breadcrumbConfig'

type BreadcrumbSegment = {
  path: string
  label: string | null
  paramName: string | null
  paramValue: string | null
}

function buildSegments(
  pathname: string,
  params: Record<string, string | undefined>
): BreadcrumbSegment[] {
  const parts = pathname.split('/').filter(Boolean)
  if (parts.length === 0) {
    return [{ path: '/', label: ROOT_LABEL, paramName: null, paramValue: null }]
  }

  const segments: BreadcrumbSegment[] = []
  let acc = ''

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]
    acc += (acc ? '/' : '') + part
    const fullPath = '/' + acc

    const paramEntry = Object.entries(params).find(
      ([, value]) => value != null && value === part
    )
    const paramName = paramEntry?.[0] ?? null
    const paramValue = paramEntry?.[1] ?? null
    const staticLabel =
      SEGMENT_LABELS[part] ?? (paramName ? PARAM_VALUE_LABELS[paramName]?.[part] : undefined)

    segments.push({
      path: fullPath,
      label: staticLabel ?? (paramName ? null : part),
      paramName,
      paramValue,
    })
  }

  return segments
}

const Breadcrumbs: FC = () => {
  const { pathname } = useLocation()
  const matches = useMatches()
  const lastMatch = matches[matches.length - 1]
  const params = (lastMatch?.params ?? {}) as Record<string, string | undefined>

  const segments = buildSegments(pathname, params)

  // Hide when at top level (single segment) - no navigation value
  if (segments.length <= 1) return null

  return (
    <Breadcrumb className="flex min-w-0 items-center overflow-hidden">
      <BreadcrumbList className="flex flex-wrap items-center gap-1.5">
        {segments.map((seg, index) => {
          const isLast = index === segments.length - 1
          // label is null only for a param segment, which always has its value
          const displayLabel =
            seg.label ??
            (seg.paramName && seg.paramValue ? (
              <BreadcrumbEntityLabel
                paramName={seg.paramName}
                paramValue={seg.paramValue}
              />
            ) : null)

          return (
            <React.Fragment key={`${index}-${seg.path}-${seg.label ?? ''}`}>
              {index > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem className="max-w-[200px] truncate">
                {isLast ? (
                  <BreadcrumbPage className="truncate">
                    {displayLabel}
                  </BreadcrumbPage>
                ) : UNLINKED_SEGMENTS.has(seg.path.slice(seg.path.lastIndexOf('/') + 1)) ? (
                  <span className="truncate text-ink-2">{displayLabel}</span>
                ) : (
                  <BreadcrumbLink render={<Link to={seg.path} />}>
                    {displayLabel}
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </React.Fragment>
          )
        })}
      </BreadcrumbList>
    </Breadcrumb>
  )
}

export default Breadcrumbs
