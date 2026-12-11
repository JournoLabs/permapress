// The Post archive's head (0178, 0292): which feature src the editor and Publish write.
import { describe, expect, test } from 'bun:test'
import { archiveFeatureSrc, assembleArchive } from '@permapress/imprint'
import { replaceSeedPropertyRefsInHtml } from '@seedprotocol/sdk'
import { FEATURE_IMAGE_REF, assemblePostArchive, postArchiveForSave, postArchiveHead } from './postArchive'

const TX = 'k0VIIPt2-Ys9uOAlDCv8ZRchoU8vQ0dqA1a5Wb8eT1g'
const ARWEAVE_URL = `https://arweave.net/raw/${TX}`
const fields = { title: 'The Case for Paper', summary: 'Why a page may never tint.' }

/** The archive as the last Publish sealed it: the placeholder resolved to the image's upload. */
const sealedWith = (url: string) =>
  replaceSeedPropertyRefsInHtml(
    assembleArchive({ ...fields, featureImage: FEATURE_IMAGE_REF }, '<p>B</p>'),
    new Map([['featureImage', url]]),
  )
const published = sealedWith(ARWEAVE_URL)

describe('the feature src (0292)', () => {
  test('is the SDK placeholder for this Post’s featureImage', () => {
    expect(FEATURE_IMAGE_REF).toBe('seed:property/featureImage')
  })

  test('no feature image: no feature block, so no placeholder to fail the Publish', async () => {
    expect((await postArchiveHead({ ...fields, featureImage: '' })).featureImage).toBeUndefined()
    expect((await postArchiveHead(fields)).featureImage).toBeUndefined()
    expect((await postArchiveHead({ ...fields, featureImage: null }, published)).featureImage).toBeUndefined()
  })

  test('never published: the placeholder', async () => {
    expect((await postArchiveHead({ ...fields, featureImage: 'img_local_1' })).featureImage).toBe(FEATURE_IMAGE_REF)
  })

  test('published and unchanged: the Arweave URL already there stays', async () => {
    expect((await postArchiveHead({ ...fields, featureImage: 'img_local_1' }, published, false)).featureImage).toBe(
      ARWEAVE_URL,
    )
    // On any gateway the reader rehosted it to, or as ar:// (htmlArweaveRefs: 'ar').
    for (const url of [`https://api.example.com/api/seed-gateway/raw/${TX}`, `ar://${TX}`]) {
      expect((await postArchiveHead({ ...fields, featureImage: 'img_local_1' }, sealedWith(url))).featureImage).toBe(url)
    }
  })

  test('edited since it was published: the placeholder, for this Publish’s upload', async () => {
    expect((await postArchiveHead({ ...fields, featureImage: 'img_local_2' }, published, true)).featureImage).toBe(
      FEATURE_IMAGE_REF,
    )
  })

  test('a publisher’s URL (from a feed’s assemble) is never kept', async () => {
    const fromFeed = assembleArchive({ ...fields, featureImage: 'https://example.com/hero.jpg' }, '<p>B</p>')
    expect((await postArchiveHead({ ...fields, featureImage: 'img_local_1' }, fromFeed, false)).featureImage).toBe(
      FEATURE_IMAGE_REF,
    )
  })

  test('an editor save keeps the published URL', async () => {
    const html = await postArchiveForSave({ ...fields, featureImage: 'img_local_1' }, '<p>C</p>', published)
    expect(archiveFeatureSrc(html)).toBe(ARWEAVE_URL)
  })
})

function fakePost(html: string, featureImage: unknown, editedNames: string[]) {
  const saves: string[] = []
  const htmlProperty = {
    value: html as unknown,
    save: async () => {
      saves.push(String(htmlProperty.value))
    },
  }
  return {
    post: {
      ...fields,
      featureImage,
      allProperties: { html: htmlProperty },
      getEditedProperties: async () => editedNames.map((propertyName) => ({ propertyName })),
    },
    htmlProperty,
    saves,
  }
}

describe('assemblePostArchive', () => {
  test('unchanged fields and image: html is left as published', async () => {
    const { post, saves } = fakePost(published, 'img_local_1', ['title'])
    await assemblePostArchive(post)
    expect(saves).toEqual([])
  })

  test('an edited image goes back to the placeholder', async () => {
    const { post, htmlProperty, saves } = fakePost(published, 'img_local_2', ['featureImage'])
    await assemblePostArchive(post)
    expect(saves.length).toBe(1)
    expect(archiveFeatureSrc(String(htmlProperty.value))).toBe(FEATURE_IMAGE_REF)
  })

  test('a removed image takes the feature block with it', async () => {
    const { post, htmlProperty } = fakePost(published, '', ['featureImage'])
    await assemblePostArchive(post)
    expect(archiveFeatureSrc(String(htmlProperty.value))).toBeUndefined()
  })

  test('an html that hasn’t resolved is a storage id, and is left alone', async () => {
    const { post, saves } = fakePost('LOCAL_STORAGE_SEED_ID', 'img_local_1', ['featureImage'])
    await assemblePostArchive(post)
    expect(saves).toEqual([])
  })
})
