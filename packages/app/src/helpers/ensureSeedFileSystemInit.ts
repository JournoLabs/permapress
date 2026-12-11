import { BaseFileManager } from '@seedprotocol/sdk'

/**
 * Until this release, PermaPress replaced Seed's `initializeFileSystem` and mounted ZenFS on
 * `OPFS/seed-fs` instead of the OPFS root, to dodge a stale SQLocal sync-access handle that
 * broke ZenFS's recursive walk. Seed now retries that error itself, and the patch split files
 * across two places: everything written through ZenFS (drafts) went under `seed-fs/`, while
 * Seed's download and resize workers write to the real OPFS root. Readers go through ZenFS,
 * so a file downloaded from Arweave — every file of a post sealed by another client — was
 * never found.
 *
 * ZenFS is mounted on the OPFS root again (Seed's own init). Before it mounts, the files
 * written under the patch are copied back to the root once, so local drafts keep their html
 * and images. `seed-fs/` is left in place as a backup.
 */

const LEGACY_MOUNT_NAME = 'seed-fs'
/** Written inside `seed-fs/` once every file is copied. Its presence skips the walk. */
const MIGRATED_MARKER = '.migrated-to-opfs-root'
const LOCK_NAME = 'permapress:seed-fs-migration'

/** Console prefix — filter DevTools with `permapress:seed-fs`. */
const LOG_PREFIX = '[permapress:seed-fs]'

type MigrationStats = { copied: number; skipped: number; failed: string[] }

function isNotFound(err: unknown): boolean {
  return (
    (err instanceof DOMException || err instanceof Error) &&
    (err.name === 'NotFoundError' || err.name === 'TypeMismatchError')
  )
}

async function getExistingDirectory(
  parent: FileSystemDirectoryHandle,
  name: string,
): Promise<FileSystemDirectoryHandle | null> {
  try {
    return await parent.getDirectoryHandle(name)
  } catch (err) {
    if (isNotFound(err)) return null
    throw err
  }
}

async function getExistingFile(
  parent: FileSystemDirectoryHandle,
  name: string,
): Promise<File | null> {
  try {
    return await (await parent.getFileHandle(name)).getFile()
  } catch (err) {
    if (isNotFound(err)) return null
    throw err
  }
}

/** SQLite lives at the real root via SQLocal; a copy from `seed-fs` could only be stale. */
function isDatabasePath(path: string[]): boolean {
  return path.includes('db')
}

async function copyMissing(
  source: FileSystemDirectoryHandle,
  target: FileSystemDirectoryHandle,
  path: string[],
  stats: MigrationStats,
): Promise<void> {
  // `entries()` is missing from TS's DOM lib for directory handles.
  const entries = (
    source as unknown as {
      entries(): AsyncIterable<[string, FileSystemDirectoryHandle | FileSystemFileHandle]>
    }
  ).entries()
  for await (const [name, handle] of entries) {
    const entryPath = [...path, name]
    if (path.length === 0 && name === MIGRATED_MARKER) continue
    try {
      if (handle.kind === 'directory') {
        if (isDatabasePath(entryPath)) continue
        const targetDir = await target.getDirectoryHandle(name, { create: true })
        await copyMissing(handle as FileSystemDirectoryHandle, targetDir, entryPath, stats)
        continue
      }
      // A download may already have put this file at the root. Keep it unless it is empty.
      const existing = await getExistingFile(target, name)
      const file = await (handle as FileSystemFileHandle).getFile()
      if (existing && (existing.size > 0 || file.size === 0)) {
        stats.skipped++
        continue
      }
      const writable = await (await target.getFileHandle(name, { create: true })).createWritable()
      await writable.write(file)
      await writable.close()
      stats.copied++
    } catch (err) {
      stats.failed.push(`${entryPath.join('/')}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }
}

async function migrateLegacyMount(): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) return
  const root = await navigator.storage.getDirectory()
  const legacy = await getExistingDirectory(root, LEGACY_MOUNT_NAME)
  if (!legacy) return
  if (await getExistingFile(legacy, MIGRATED_MARKER)) return

  const stats: MigrationStats = { copied: 0, skipped: 0, failed: [] }
  await copyMissing(legacy, root, [], stats)

  if (stats.failed.length > 0) {
    // No marker: the next load retries the files that failed (copied ones are skipped).
    console.warn(`${LOG_PREFIX} copied ${stats.copied} files back to the OPFS root; ${stats.failed.length} failed`, stats)
    return
  }
  const marker = await (await legacy.getFileHandle(MIGRATED_MARKER, { create: true })).createWritable()
  await marker.write(new Date().toISOString())
  await marker.close()
  console.info(`${LOG_PREFIX} copied ${stats.copied} files back to the OPFS root (${stats.skipped} already there)`)
}

let migration: Promise<void> | null = null

/** Runs once per page; tabs take turns through a Web Lock so two never copy at once. */
function migrateLegacyMountOnce(): Promise<void> {
  migration ??= (async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.locks?.request) {
        await navigator.locks.request(LOCK_NAME, () => migrateLegacyMount())
      } else {
        await migrateLegacyMount()
      }
    } catch (err) {
      // Never block the workspace on this; drafts' files stay readable in `seed-fs/`.
      console.warn(`${LOG_PREFIX} migration failed`, err)
    }
  })()
  return migration
}

const initializeFileSystem = BaseFileManager.initializeFileSystem.bind(BaseFileManager)

BaseFileManager.initializeFileSystem = async (workingDir?: string) => {
  await migrateLegacyMountOnce()
  return initializeFileSystem(workingDir)
}
