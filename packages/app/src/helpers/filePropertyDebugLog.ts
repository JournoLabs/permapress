import { BaseFileManager } from '@seedprotocol/sdk'
import { isFilePropertyValueResolved, type FilePropertyKind } from '~/helpers/filePropertyValue'
import { perfBuild } from '~/helpers/perfProfile'

/** Console prefix — filter DevTools with `permapress:files`. */
export const FILE_PROPERTY_DEBUG_PREFIX = '[permapress:files]'

/**
 * When a file-backed property's file isn't found, its `value` is undefined and `valueStatus` is
 * `'missing'` (Seed 0.7.13). These logs say which file was looked for and what OPFS actually
 * holds, so a post whose file is on disk but not shown can be diagnosed. They list OPFS through
 * the file manager's internals, so only builds that have the profiler (`perfBuild`: dev, or
 * `VITE_PERF_PROFILE=1`) log; production drops them.
 */

// SDK getters return `string | void`; keep this loose so any ItemProperty shape fits.
type FilePropertyLike = {
  propertyName?: unknown
  seedLocalId?: unknown
  seedUid?: unknown
  status?: unknown
  value?: unknown
  valueStatus?: unknown
  missingFile?: { path?: string } | null
  refResolvedValue?: unknown
  localStorageDir?: unknown
  localStoragePath?: unknown
}

const alreadyLogged = new Set<string>()

function describeValue(value: unknown): unknown {
  if (value == null) return value
  if (typeof value === 'string') {
    return value.length > 120 ? `${value.slice(0, 120)}… (${value.length} chars)` : value
  }
  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    return `Blob(${value.type || 'no type'}, ${value.size} bytes)`
  }
  return typeof value
}

function snapshotOf(property: FilePropertyLike): Record<string, unknown> {
  return {
    propertyName: property.propertyName,
    seedLocalId: property.seedLocalId,
    seedUid: property.seedUid,
    status: property.status,
    valueStatus: property.valueStatus,
    missingFile: property.missingFile?.path,
    value: describeValue(property.value),
    refResolvedValue: property.refResolvedValue,
    localStorageDir: property.localStorageDir,
    localStoragePath: property.localStoragePath,
  }
}

type FsLike = {
  promises: {
    readdir: (path: string) => Promise<string[]>
    stat: (path: string) => Promise<{ isFile: () => boolean }>
  }
}

const fileManager = BaseFileManager as unknown as {
  getFs: () => Promise<FsLike>
  getFilesPath: (...parts: string[]) => string
  pathExists: (path: string) => Promise<boolean>
}

/** What OPFS holds in the property's directory, and which entries the lookups' needles match. */
async function describeOpfs(
  kind: FilePropertyKind,
  needles: string[],
): Promise<Record<string, unknown>> {
  const dir = kind === 'html' ? 'html' : 'images'
  try {
    const dirPath = fileManager.getFilesPath(dir)
    if (!(await fileManager.pathExists(dirPath))) return { dirPath, exists: false }
    const fs = await fileManager.getFs()
    const entries = await fs.promises.readdir(dirPath)
    const files: string[] = []
    const sizeDirs: string[] = []
    for (const entry of entries) {
      try {
        const stat = await fs.promises.stat(fileManager.getFilesPath(dir, entry))
        ;(stat.isFile() ? files : sizeDirs).push(entry)
      } catch {
        files.push(entry)
      }
    }
    // SDK lookups match basename.includes(needle); SeedImage reads exactly `images/${needle}`.
    const includesMatches = Object.fromEntries(
      needles.map((needle) => [needle, files.filter((f) => f.includes(needle))]),
    )
    const exactMatches = Object.fromEntries(
      needles.map((needle) => [needle, files.includes(needle)]),
    )
    return {
      dirPath,
      needles,
      includesMatches,
      exactMatches,
      sizeDirs,
      fileCount: files.length,
      files: files.length <= 40 ? files : [...files.slice(0, 40), `… ${files.length - 40} more`],
    }
  } catch (error) {
    return { dir, error: error instanceof Error ? error.message : String(error) }
  }
}

/**
 * Warns once per property state when a file-backed property has settled on a value the UI
 * can't render. Pass `force` to log even when it looks resolved (e.g. it arrived too late).
 */
export function logFilePropertyIfUnresolved({
  where,
  kind,
  property,
  isLoading,
  reason,
  force = false,
  extra,
}: {
  where: string
  kind: FilePropertyKind
  property: FilePropertyLike | null | undefined
  isLoading?: boolean
  reason?: string
  force?: boolean
  extra?: Record<string, unknown>
}): void {
  if (!perfBuild || isLoading || property?.valueStatus === 'fetching') return
  const value = property?.value
  if (!force && property && property.valueStatus !== 'missing' && isFilePropertyValueResolved(kind, value)) return

  const snapshot = property ? snapshotOf(property) : { property: null }
  const key = [
    where,
    kind,
    snapshot.seedLocalId ?? snapshot.seedUid,
    snapshot.status,
    String(snapshot.value),
    String(snapshot.refResolvedValue),
    reason,
  ].join('|')
  if (alreadyLogged.has(key)) return
  alreadyLogged.add(key)

  const needles = [
    property?.refResolvedValue,
    property?.missingFile?.path?.split('/').pop(),
  ].filter((n): n is string => typeof n === 'string' && n.length > 0 && !n.startsWith('blob:'))

  void describeOpfs(kind, Array.from(new Set(needles))).then((opfs) => {
    console.warn(`${FILE_PROPERTY_DEBUG_PREFIX} ${where}: ${reason ?? `${kind} did not resolve`}`, {
      ...snapshot,
      ...extra,
      opfs,
    })
  })
}
