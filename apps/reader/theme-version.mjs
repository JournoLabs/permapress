/**
 * The theme version (0136): the version of the Imprint typesetting build the site deploys. It is
 * a content hash of the files that decide how a head is typeset and how its share card is drawn,
 * so it moves when one of them changes and not otherwise. Open question 23 asks whether this is
 * the right definition for the page render key; the share-image URL (0206) is its first user.
 */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..')

/** Imprint (band, accents, tokens), the reader's components and fonts, and the card. */
const INPUTS = [
  'packages/imprint/src',
  'packages/imprint/styles',
  'packages/reader-ui/src',
  'packages/reader-ui/fonts',
  'packages/reader-ui/host.css',
  'apps/reader/src/lib/og',
]

const files = (path) =>
  statSync(path).isDirectory()
    ? readdirSync(path).flatMap((name) => files(join(path, name)))
    : /\.test\.[jt]sx?$/.test(path)
      ? []
      : [path]

export function themeVersion() {
  const hash = createHash('sha256')
  for (const file of INPUTS.flatMap((input) => files(join(repo, input))).sort()) {
    hash.update(relative(repo, file)).update('\0').update(readFileSync(file)).update('\0')
  }
  return hash.digest('hex').slice(0, 12)
}
