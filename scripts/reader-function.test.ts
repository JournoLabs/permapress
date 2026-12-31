import { afterEach, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { missingLinuxBinaries } from './reader-function.mjs'

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

const elf = (machine: number) => {
  const header = Buffer.alloc(64)
  header.writeUInt32BE(0x7f454c46, 0)
  header.writeUInt16LE(machine, 18)
  return header
}

/** A function holding `native`, laid out as Bun does, with the binaries given by platform. */
function fakeFunction(binaries: Record<string, Buffer>) {
  const dir = mkdtempSync(join(tmpdir(), 'reader-function-'))
  dirs.push(dir)
  const store = join(dir, 'node_modules/.bun')
  const beside = join(store, 'native@1.0.0/node_modules')
  mkdirSync(join(beside, 'native'), { recursive: true })
  const optionalDependencies = { 'native-darwin-arm64': '1.0.0', 'native-linux-x64-gnu': '1.0.0', 'native-linux-x64-musl': '1.0.0' }
  writeFileSync(join(beside, 'native/package.json'), JSON.stringify({ name: 'native', optionalDependencies }))
  // The app's own link to it, which has none of the platforms beside it.
  mkdirSync(join(dir, 'apps/reader/node_modules'), { recursive: true })
  symlinkSync(join(beside, 'native'), join(dir, 'apps/reader/node_modules/native'))
  for (const [platform, bytes] of Object.entries(binaries)) {
    const target = join(store, `native-${platform}@1.0.0/node_modules/native-${platform}`)
    mkdirSync(target, { recursive: true })
    writeFileSync(join(target, `native.${platform}.node`), bytes)
    symlinkSync(target, join(beside, `native-${platform}`))
  }
  return dir
}

test("a function with only the build machine's binary is missing the Linux one", () => {
  expect(missingLinuxBinaries(fakeFunction({ 'darwin-arm64': Buffer.alloc(64) }))).toEqual(['native-linux-x64-gnu'])
})

test('a function with the Linux binary beside another is complete', () => {
  expect(missingLinuxBinaries(fakeFunction({ 'darwin-arm64': Buffer.alloc(64), 'linux-x64-gnu': elf(0x3e) }))).toEqual([])
})

test('a binary for another machine under the Linux name is missing', () => {
  expect(missingLinuxBinaries(fakeFunction({ 'linux-x64-gnu': elf(0xb7) }))).toEqual(['native-linux-x64-gnu'])
})
