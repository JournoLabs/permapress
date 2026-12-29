/**
 * Deletes old files from Query's record cache (`CACHE_DIR`). A file is never read once it is older
 * than `CACHE_TTL` and is otherwise deleted only when its record is asked for again, so they pile
 * up. Plain JS, because Node loads it outside the bundle.
 */
import { readdir, stat, unlink } from 'node:fs/promises'
import { join } from 'node:path'

/** `ENOENT`, for a folder not made yet or a file already gone, becomes `instead`. */
const unlessGone = (instead) => (error) => {
  if (error.code !== 'ENOENT') throw error
  return instead
}

/**
 * @param {string} dir
 * @param {number} olderThanMs by modified time
 * @param {number} [now]
 * @returns {Promise<number>} the number of files deleted
 */
export async function sweepCache(dir, olderThanMs, now = Date.now()) {
  let deleted = 0
  for (const folder of ['items', 'collections']) {
    const names = await readdir(join(dir, folder)).catch(unlessGone([]))
    for (const name of names) {
      if (!name.endsWith('.json')) continue
      const path = join(dir, folder, name)
      const found = await stat(path).catch(unlessGone(null))
      if (!found || now - found.mtimeMs <= olderThanMs) continue
      deleted += await unlink(path).then(() => 1, unlessGone(0))
    }
  }
  return deleted
}
