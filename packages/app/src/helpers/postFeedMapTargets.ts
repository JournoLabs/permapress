import type { TargetProperty } from '@seedprotocol/mapping'

/**
 * Post model properties authors map onto from RSS (publication is fixed at connect time).
 * Image / File dataTypes match package autoMap / applyMapping coerce.
 * Required fields drive coverage / defaultRows filter (0121).
 */
export const POST_FEED_MAP_TARGETS: TargetProperty[] = [
  { name: 'title', dataType: 'Text', required: true },
  { name: 'slug', dataType: 'String', required: true },
  { name: 'summary', dataType: 'Text' },
  { name: 'html', dataType: 'Html', required: true },
  { name: 'featureImage', dataType: 'Image' },
  { name: 'audio', dataType: 'File' },
  { name: 'video', dataType: 'File' },
  { name: 'importUrl', dataType: 'String' },
  { name: 'datePublished', dataType: 'String' },
  { name: 'authors', dataType: 'List', refValueType: 'Relation', ref: 'Identity' },
]
