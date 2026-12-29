// What a claim link says about the byline: only what the host would print (0246, 0348).
import { beforeEach, expect, mock, test } from 'bun:test'
import type { ListedSeed } from '@permapress/imprint'

const uid = (n: string) => `0x${n.repeat(64)}`
const [STAND_IN, PUB, ANOTHER] = [uid('1'), uid('2'), uid('3')]
const OWNER = `0x${'0a'.repeat(20)}`
const STRANGER = `0x${'0c'.repeat(20)}`
let seeds: Record<string, ListedSeed>
let naming: ListedSeed[] | Error

const seed = (seedUid: string, attester: string, data: Record<string, unknown>): ListedSeed => ({
  seedUid,
  attester,
  timeCreated: Date.UTC(2026, 9, 3) / 1000,
  data,
})
mock.module('~/helpers/hostListings', () => ({
  hostGetSeed: async (id: string) => seeds[id] ?? null,
  hostPostsNaming: async (id: string) => {
    expect(id).toBe(STAND_IN)
    if (naming instanceof Error) throw naming
    return naming
  },
}))
const { readKeptByline } = await import('./keptByline')

beforeEach(() => {
  seeds = {
    [STAND_IN]: seed(STAND_IN, OWNER, { displayName: 'Jane Doe', keptFor: PUB }),
    [PUB]: seed(PUB, OWNER, { name: 'Saltline Press' }),
  }
  naming = [seed(uid('8'), OWNER, { title: 'Low tide', authors: [STAND_IN], publication: PUB })]
})

test('names the byline, its publication and every post that names it', async () => {
  const byline = await readKeptByline(STAND_IN)
  expect(byline).toMatchObject({ name: 'Jane Doe', publicationName: 'Saltline Press' })
  expect(byline!.posts).toEqual([
    { uid: uid('8'), title: 'Low tide', date: '3 Oct 2026', path: expect.stringMatching(/saltline-press.*low-tide/) },
  ])
})

test('lists an untitled post too', async () => {
  naming = [seed(uid('9'), OWNER, { authors: [STAND_IN], publication: PUB })]
  expect((await readKeptByline(STAND_IN))!.posts).toEqual([
    { uid: uid('9'), title: 'Untitled post', date: '3 Oct 2026', path: expect.stringMatching(/saltline-press.*post-/) },
  ])
})

test('posts that couldn’t be read are not called none', async () => {
  naming = new Error('indexer down')
  await expect(readKeptByline(STAND_IN)).rejects.toThrow('indexer down')
  expect((await readKeptByline(STAND_IN, { posts: false }))!.posts).toEqual([])
})

test("a record that points at someone else's publication isn't asked for in its name", async () => {
  seeds[PUB] = seed(PUB, STRANGER, { name: 'A paper of note' })
  expect(await readKeptByline(STAND_IN)).toBeNull()
})

test('an unpublished one, or an ordinary identity, is no kept byline', async () => {
  seeds[STAND_IN] = seed(STAND_IN, OWNER, { displayName: 'Jane Doe' })
  expect(await readKeptByline(STAND_IN)).toBeNull()
  delete seeds[STAND_IN]
  expect(await readKeptByline(STAND_IN)).toBeNull()
})
