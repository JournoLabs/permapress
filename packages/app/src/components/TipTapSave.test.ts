// What a save writes beside the body: the title taken from a first heading, and the feature image
// taken from the first body image. The editor is the real one; Seed is a plain object.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import type { Editor } from '@tiptap/react'
import { JSDOM } from 'jsdom'
import { archiveBody, assembleArchive } from '@permapress/imprint'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const w = dom.window as any
Object.assign(globalThis, {
  window: w, document: w.document, navigator: w.navigator, Node: w.Node, Element: w.Element, HTMLElement: w.HTMLElement,
  DOMParser: w.DOMParser, getComputedStyle: w.getComputedStyle, MutationObserver: w.MutationObserver,
  requestAnimationFrame: (cb: any) => setTimeout(cb, 0), cancelAnimationFrame: clearTimeout,
  IS_REACT_ACT_ENVIRONMENT: true,
})
w.Range.prototype.getClientRects = () => []
w.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0 })

type FakePost = { title?: string; html?: string; featureImage?: string; unload: () => void }
let post: FakePost

const React = await import('react')
const { act } = React

mock.module('@seedprotocol/sdk', () => ({
  getCorrectId: (id: string) => ({ localId: id, uid: undefined }),
  Item: { retain: () => false },
}))
mock.module('@seedprotocol/react', () => ({
  useItem: () => ({ item: post, isLoading: false }),
  useItemProperty: () => ({ property: { value: post.html }, isLoading: false, valueStatus: 'resolved' }),
}))
mock.module('~/components/Editor/ui/editor/bubble-menu', () => ({ EditorBubbleMenu: () => null }))
mock.module('~/components/Editor/ui/editor/extensions/image-resizer', () => ({ ImageResizer: () => null }))
mock.module('~/helpers/image', () => ({
  blobToDataUrl: async () => '',
  featureImageFromSrc: async (src: string) => `inlined ${src}`,
}))
/** While set, building the archive waits for it. */
let archiveHeld: Promise<void> | undefined
mock.module('~/helpers/postArchive', () => ({
  postArchiveForSave: async (fields: { title?: string }, body: string) => {
    await archiveHeld
    return assembleArchive({ title: fields.title }, body)
  },
}))

let editor: Editor
const novel = await import('~/components/Editor/ui/editor/index')
const { useNovelEditor } = novel
mock.module('~/components/Editor/ui/editor/index', () => ({
  useNovelEditor: (options: Parameters<typeof useNovelEditor>[0]) => {
    const made = useNovelEditor(options)
    if (made) editor = made as unknown as Editor
    return made
  },
}))

const { default: TipTap } = await import('./TipTap')
const { createRoot } = await import('react-dom/client')

let root: ReturnType<typeof createRoot> | undefined
const close = async () => {
  await act(async () => root?.unmount())
  root = undefined
}
const open = async (fields: Partial<FakePost> = {}) => {
  Object.assign(post, fields)
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root!.render(React.createElement(TipTap, { postId: 'post-1', editable: true })))
  await act(async () => { await Bun.sleep(5) })
}
const edit = (change: (e: Editor) => void) => act(async () => { change(editor); await Bun.sleep(1) })
/** Typed at the cursor, saved after each character. */
const type = async (text: string) => {
  for (const char of text) await edit((e) => e.view.dispatch(e.state.tr.insertText(char)))
}
const backspace = (count: number) =>
  edit((e) => e.view.dispatch(e.state.tr.delete(e.state.selection.from - count, e.state.selection.from)))

const bodyOf = (p: FakePost) => archiveBody(p.html ?? '', {})

beforeEach(() => {
  post = { unload: () => {} }
  archiveHeld = undefined
})
afterEach(async () => {
  await close()
  document.body.innerHTML = ''
})

test('a title typed as a heading is saved whole', async () => {
  await open()
  await edit((e) => e.commands.setHeading({ level: 1 }))
  await type('My story')
  expect(post.title).toBe('My story')
})

test('changing the heading later in the same visit changes the title', async () => {
  await open()
  await edit((e) => e.commands.setHeading({ level: 1 }))
  await type('My story')
  await backspace(5)
  await type('book')
  expect(post.title).toBe('My book')
})

test('a title set in Details is kept, even once it matches the heading again', async () => {
  await open()
  await edit((e) => e.commands.setHeading({ level: 1 }))
  await type('My story')
  post.title = 'From Details'
  await type('!')
  expect(post.title).toBe('From Details')
  post.title = 'My story'
  await type('?')
  expect(post.title).toBe('My story')
})

test('a title set in Details while a save is under way is kept', async () => {
  await open()
  await edit((e) => e.commands.setHeading({ level: 1 }))
  await type('My')
  const held = Promise.withResolvers<void>()
  archiveHeld = held.promise
  await type('!')
  post.title = 'From Details'
  await act(async () => { held.resolve(); await Bun.sleep(1) })
  expect(post.title).toBe('From Details')
})

test('a title that came with the post is kept, even when the heading matches it', async () => {
  await open({ title: 'Imported', html: assembleArchive({ title: 'Imported' }, '<h1>Imported</h1><p>Text</p>') })
  await edit((e) => e.commands.setTextSelection(9))
  await type(' and edited')
  expect(bodyOf(post)).toContain('Imported and edited')
  expect(post.title).toBe('Imported')
})

test('after a reload the title taken from a heading is left alone', async () => {
  await open()
  await edit((e) => e.commands.setHeading({ level: 1 }))
  await type('My story')
  await close()
  await open()
  await edit((e) => e.commands.setTextSelection(9))
  await type(' again')
  expect(bodyOf(post)).toContain('My story again')
  expect(post.title).toBe('My story')
})

test('emptying the heading empties the title it gave, and typing a new one fills it', async () => {
  await open()
  await edit((e) => e.commands.setHeading({ level: 1 }))
  await type('My')
  await backspace(1)
  await backspace(1)
  expect(post.title).toBe('')
  await type('Other')
  expect(post.title).toBe('Other')
})

test('turning the heading into a paragraph, or removing it, leaves the title', async () => {
  await open()
  await edit((e) => e.commands.setHeading({ level: 1 }))
  await type('My story')
  await edit((e) => e.commands.setParagraph())
  expect(post.title).toBe('My story')
  await edit((e) => e.commands.setHeading({ level: 1 }))
  await edit((e) => e.commands.insertContentAt(e.state.doc.content.size, '<p>Text</p>'))
  await edit((e) => e.view.dispatch(e.state.tr.delete(0, e.state.doc.firstChild!.nodeSize)))
  expect(bodyOf(post)).toBe('<p>Text</p>')
  expect(post.title).toBe('My story')
})

const PNG = (name: string) => `https://example.com/${name}.png`
const img = (name: string) => `<img src="${PNG(name)}">`
const withImage = () => assembleArchive({ title: 'Post' }, `<p>Text</p>${img('a')}`)
const atEnd = (html: string) => edit((e) => e.commands.insertContentAt(e.state.doc.content.size, html))
const atStart = (html: string) => edit((e) => e.commands.insertContentAt(0, html))

test('removing the featured image lasts through the next body edit', async () => {
  await open({ title: 'Post', html: withImage(), featureImage: 'imported' })
  post.featureImage = undefined
  await edit((e) => e.commands.setTextSelection(5))
  await type('!')
  expect(post.featureImage).toBeUndefined()
  // And after a reload.
  await close()
  await open()
  await edit((e) => e.commands.setTextSelection(5))
  await type('?')
  expect(bodyOf(post)).toContain('Text?!')
  expect(post.featureImage).toBeUndefined()
})

test('a post opened with body images and no featured image is not given one by typing', async () => {
  await open({ title: 'Post', html: withImage() })
  await edit((e) => e.commands.setTextSelection(5))
  await type('!')
  expect(post.featureImage).toBeUndefined()
})

test('the first image added to the body becomes the featured image', async () => {
  await open()
  await type('Text')
  await atEnd(img('a'))
  expect(post.featureImage).toBe(`inlined ${PNG('a')}`)
})

test('an image the editor made the featured image stays removed', async () => {
  await open()
  await atEnd(img('a'))
  post.featureImage = undefined
  await atEnd('<p>More</p>')
  expect(post.featureImage).toBeUndefined()
})

test('an image added while there was a featured image does not replace it once it is removed', async () => {
  await open({ title: 'Post', html: '<p>Text</p>', featureImage: 'chosen' })
  await atEnd(img('a'))
  post.featureImage = undefined
  await atEnd('<p>More</p>')
  expect(post.featureImage).toBeUndefined()
})

test('a new image above the others becomes the featured image; one below them does not', async () => {
  await open({ title: 'Post', html: withImage() })
  await atEnd(img('below'))
  expect(post.featureImage).toBeUndefined()
  await atStart(img('above'))
  expect(post.featureImage).toBe(`inlined ${PNG('above')}`)
})

test('deleting the first image does not make the next one the featured image', async () => {
  await open({ title: 'Post', html: assembleArchive({ title: 'Post' }, `${img('a')}<p>Text</p>${img('b')}`) })
  await edit((e) => e.view.dispatch(e.state.tr.delete(0, 1)))
  expect(bodyOf(post)).not.toContain(PNG('a'))
  expect(post.featureImage).toBeUndefined()
})
