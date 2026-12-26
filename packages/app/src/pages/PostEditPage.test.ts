// `/posts/:postId/edit` keeps its page mounted when only the id changes, so one post's
// editor, its saves and its open panels must not carry over to the next post.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const React = await import('react')
const { act, createElement: h } = React

type FakePost = { seedLocalId: string; title: string; html: string; featureImage?: string; holds: number; unload: () => void }
const makePost = (id: string): FakePost => ({
  seedLocalId: id,
  title: `Title ${id}`,
  html: `<p>Body ${id}</p>`,
  holds: 0,
  unload() { this.holds -= 1 },
})
let posts: Record<string, FakePost> = {}

// Stands in for the TipTap editor: one per mount, as useEditor makes it. `images` are the srcs
// its document holds.
type FakeEditor = ReturnType<typeof makeEditor>
function makeEditor(update: { current: (args: { editor: FakeEditor }) => void }) {
  const editor = {
    content: '',
    images: [] as string[],
    isEditable: true,
    commands: { setContent: (value: string) => { editor.content = value } },
    state: {
      doc: {
        descendants: (visit: (node: unknown, pos: number) => void) =>
          editor.images.forEach((src, i) => visit({ type: { name: 'image' }, attrs: { src } }, i + 1)),
      },
    },
    getHTML: () => editor.content,
    setEditable: () => {},
    isActive: () => false,
    chain: () => ({ focus: () => ({ run: () => {} }) }),
    type: (value: string, images: string[] = []) => {
      editor.content = value
      editor.images = images
      update.current({ editor })
    },
  }
  return editor
}
let editor: FakeEditor

/** Fetches of a feature image, finished by the test. */
let imageFetches: ((dataUrl: string | undefined) => void)[] = []

mock.module('@seedprotocol/sdk', () => ({
  getCorrectId: (id: string) => ({ localId: id || undefined, uid: undefined }),
  Item: { retain: (post: FakePost) => { post.holds += 1; return true } },
}))
mock.module('@seedprotocol/react', () => ({
  useItem: ({ seedLocalId }: { seedLocalId?: string }) => ({ item: posts[seedLocalId ?? ''], isLoading: false }),
  useItemProperty: ({ propertyName, seedLocalId }: { propertyName: string; seedLocalId?: string }) => {
    const value = (posts[seedLocalId ?? ''] as Record<string, unknown> | undefined)?.[propertyName]
    return { property: value === undefined ? undefined : { value }, isLoading: false, valueStatus: 'resolved' }
  },
}))
mock.module('@tiptap/react', () => ({ EditorContent: () => h('div') }))
mock.module('~/components/Editor/ui/editor/index', () => ({
  useNovelEditor: ({ onUpdate }: { onUpdate: (args: { editor: FakeEditor }) => void }) => {
    const update = React.useRef(onUpdate)
    update.current = onUpdate
    const [created] = React.useState(() => makeEditor(update))
    editor = created
    return created
  },
}))
mock.module('~/components/Editor/ui/editor/bubble-menu', () => ({ EditorBubbleMenu: () => null }))
mock.module('~/components/Editor/ui/editor/extensions/image-resizer', () => ({ ImageResizer: () => null }))
mock.module('~/helpers/image', () => ({
  featureImageFromSrc: () => new Promise((resolve) => imageFetches.push(resolve)),
}))
mock.module('~/helpers/postArchive', () => ({
  assemblePostArchive: async () => {},
  postArchiveForSave: async (_fields: unknown, body: string) => body,
}))

mock.module('~/hooks/useManagePublish', () => ({
  useManagePublish: ({ routeId }: { routeId: string }) => ({
    item: posts[routeId],
    seedLocalId: routeId,
    routeLocalId: routeId,
    owned: true,
    pendingCount: 0,
    pendingState: { pendingDiff: { pendingProperties: [] }, seedPublishState: {} },
    headActions: {},
    liveFact: {},
  }),
}))
mock.module('~/hooks/usePostLivePage', () => ({ usePostLivePage: () => null }))
mock.module('~/hooks/useRestorePostFromTrashOnPublish', () => ({ useRestorePostFromTrashFromItem: () => {} }))
mock.module('~/helpers/easAttestationUrl', () => ({ easAttestationViewUrl: () => null }))
mock.module('~/helpers/bylineAsk', () => ({ bylineAskNeeded: () => false }))
mock.module('~/helpers/trash', () => ({ moveToTrash: async () => false }))
mock.module('~/components/Page/PageContainer', () => ({
  default: ({ children }: { children: unknown }) => h('div', null, children as never),
}))
mock.module('~/components/Post/PublishBylineAsk', () => ({ default: () => null }))
mock.module('~/components/Manage/LiveFact', () => ({ default: () => null }))
mock.module('~/components/Start/FirstTimeNote', () => ({ default: () => null }))
mock.module('~/components/Preview/managePreview', () => ({ previewFact: () => null }))
mock.module('~/components/Preview/PostPreviewPage', () => ({ default: () => null }))
mock.module('~/components/Manage/PublishHeadActions', () => ({
  default: ({ onDetails }: { onDetails: () => void }) => h('button', { onClick: onDetails }, 'Details'),
}))
mock.module('~/components/Post/PostDetailsGuest', () => ({
  default: ({ open, postId }: { open: boolean; postId: string }) => (open ? h('aside', null, postId) : null),
}))

const { createRoot } = await import('react-dom/client')
const { MemoryRouter, Route, Routes, useNavigate } = await import('react-router')
const { default: PostEditPage } = await import('./PostEditPage')

let root: ReturnType<typeof createRoot>
let navigate: ReturnType<typeof useNavigate>
const Nav = () => {
  navigate = useNavigate()
  return null
}
const goTo = (id: string) => act(async () => { await navigate(`/posts/${id}/edit`) })

beforeEach(async () => {
  posts = { a: makePost('a'), b: makePost('b') }
  imageFetches = []
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () =>
    root.render(
      h(
        MemoryRouter,
        { initialEntries: ['/posts/a/edit'] },
        h(Nav),
        h(Routes, null, h(Route, { path: '/posts/:postId/edit', element: h(PostEditPage) })),
      ),
    ),
  )
})
afterEach(async () => {
  await act(async () => root.unmount())
  document.body.innerHTML = ''
})

test('going straight to another post opens its body, and typing saves only to it', async () => {
  expect(editor.content).toBe('<p>Body a</p>')
  await act(async () => editor.type('<p>Body a, edited</p>'))

  await goTo('b')
  expect(editor.content).toBe('<p>Body b</p>')

  await act(async () => editor.type(`${editor.content}<p>more</p>`))
  expect(posts.b.html).toBe('<p>Body b</p><p>more</p>')
  expect(posts.a.html).toBe('<p>Body a, edited</p>')
})

test('text is saved without waiting for the feature image to be fetched', async () => {
  await act(async () => editor.type('<p>With image</p>', ['https://example.com/a.png']))
  expect(imageFetches.length).toBe(1)
  expect(posts.a.html).toBe('<p>With image</p>')
})

test('a feature image still being fetched at the switch goes to the post it came from', async () => {
  await act(async () => editor.type('<p>With image</p>', ['https://example.com/a.png']))
  await goTo('b')
  await act(async () => editor.type('<p>Body b, edited</p>'))
  // Seed unloads an item nobody holds, and an unloaded item refuses writes.
  expect(posts.a.holds).toBe(1)

  await act(async () => imageFetches[0]!('data:image/png;base64,AA=='))
  expect(posts.a.featureImage).toBe('data:image/png;base64,AA==')
  expect(posts.a.html).toBe('<p>With image</p>')
  expect(posts.a.holds).toBe(0)
  expect(posts.b.featureImage).toBeUndefined()
  expect(posts.b.html).toBe('<p>Body b, edited</p>')
})

test('a save left from an earlier visit does not overwrite what was typed on the way back', async () => {
  await act(async () => editor.type('<p>First visit</p>', ['https://example.com/a.png']))
  await goTo('b')
  await goTo('a')
  await act(async () => editor.type('<p>Second visit</p>'))

  await act(async () => imageFetches[0]!('data:image/png;base64,AA=='))
  expect(posts.a.html).toBe('<p>Second visit</p>')
})

test('a feature image chosen while the body image was fetched is kept', async () => {
  await act(async () => editor.type('<p>With image</p>', ['https://example.com/a.png']))
  posts.a.featureImage = 'chosen'
  await act(async () => imageFetches[0]!('data:image/png;base64,AA=='))
  expect(posts.a.featureImage).toBe('chosen')
})

test('Details opened on one post is closed on the next', async () => {
  await act(async () => document.querySelector('button')!.click())
  expect(document.querySelector('aside')?.textContent).toBe('a')
  await goTo('b')
  expect(document.querySelectorAll('aside').length).toBe(0)
})
