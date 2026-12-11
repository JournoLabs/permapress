// The post editor waits on the html property's `valueStatus` (Seed 0.7.13), not a timer: loading
// while it's 'fetching', open and empty when it's 'missing', and the body put in without a
// remount when the file arrives, unless the author has typed since.
import { afterEach, expect, mock, test } from 'bun:test'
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

type HtmlState = {
  isLoading: boolean
  valueStatus?: 'resolved' | 'fetching' | 'missing'
  value?: unknown
}

// The html property's state; a change redraws useItemProperty's readers, as Seed's hook does.
const listeners = new Set<() => void>()
let version = 0
let html: HtmlState = { isLoading: true }
const setHtml = (next: HtmlState) => {
  html = next
  version += 1
  for (const l of listeners) l()
}

const post = { title: 'Title', html: undefined as string | undefined }

// Stands in for the TipTap editor: setContent replaces the document and emits no update.
type FakeEditor = ReturnType<typeof makeEditor>
function makeEditor(onUpdate: (args: { editor: FakeEditor }) => void) {
  const editor = {
    content: '',
    setContents: [] as string[],
    isEditable: false,
    commands: {
      setContent: (value: string) => {
        editor.content = value
        editor.setContents.push(value)
      },
    },
    getHTML: () => editor.content,
    setEditable: (value: boolean) => { editor.isEditable = value },
    isActive: () => false,
    chain: () => ({ focus: () => ({ run: () => {} }) }),
    // The author typing: the document changes and onUpdate runs.
    type: (value: string) => {
      editor.content = value
      onUpdate({ editor })
    },
  }
  return editor
}
let editor: FakeEditor | undefined

const React = await import('react')
const { act } = React

mock.module('@seedprotocol/react', () => ({
  useItem: () => ({ item: post, isLoading: false }),
  useItemProperty: () => {
    React.useSyncExternalStore(
      (l) => {
        listeners.add(l)
        return () => listeners.delete(l)
      },
      () => version,
    )
    const property = html.isLoading
      ? undefined
      : { propertyName: 'html', value: html.value, valueStatus: html.valueStatus }
    return { property, isLoading: html.isLoading, valueStatus: property?.valueStatus, error: null }
  },
}))
mock.module('@seedprotocol/sdk', () => ({
  getCorrectId: (id: string) => ({ localId: id, uid: undefined }),
}))
mock.module('@tiptap/react', () => ({
  EditorContent: ({ className }: { className?: string }) =>
    React.createElement('div', { 'data-editor': '', className }),
}))
mock.module('~/components/Editor/ui/editor/index', () => ({
  useNovelEditor: ({ onUpdate }: { onUpdate: (args: { editor: FakeEditor }) => void }) => {
    const [created] = React.useState(() => makeEditor(onUpdate))
    editor = created
    return created
  },
}))
mock.module('~/components/Editor/ui/editor/bubble-menu', () => ({ EditorBubbleMenu: () => null }))
mock.module('~/components/Editor/ui/editor/extensions/image-resizer', () => ({ ImageResizer: () => null }))
mock.module('~/helpers/image', () => ({ featureImageFromSrc: async () => undefined }))
mock.module('~/helpers/filePropertyDebugLog', () => ({ logFilePropertyIfUnresolved: () => {} }))
// A save writes the body as html, so the property comes back with the author's own edits.
mock.module('~/helpers/postArchive', () => ({
  postArchiveForSave: async (_fields: unknown, body: string) => body,
}))

const { default: TipTap } = await import('./TipTap')
const { createRoot } = await import('react-dom/client')

let root: ReturnType<typeof createRoot> | undefined
let container: HTMLElement

async function mount() {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root!.render(React.createElement(TipTap, { postId: 'post-1', editable: true }))
  })
}

const isLoadingShown = () => container.textContent?.includes('Loading') ?? false
const isEditorVisible = () =>
  container.querySelector('[data-editor]')?.className.includes('invisible') === false

afterEach(async () => {
  await act(async () => root?.unmount())
  root = undefined
  editor = undefined
  container.remove()
  html = { isLoading: true }
  post.html = undefined
})

test('shows loading while the body is fetching, then opens on it', async () => {
  setHtml({ isLoading: true })
  await mount()
  expect(isLoadingShown()).toBe(true)

  await act(async () => setHtml({ isLoading: false, valueStatus: 'fetching', value: undefined }))
  expect(isLoadingShown()).toBe(true)
  expect(isEditorVisible()).toBe(false)
  expect(editor!.setContents).toEqual([])

  await act(async () => setHtml({ isLoading: false, valueStatus: 'resolved', value: '<p>The body</p>' }))
  expect(isLoadingShown()).toBe(false)
  expect(isEditorVisible()).toBe(true)
  expect(editor!.content).toBe('<p>The body</p>')
})

test('a missing body opens the editor empty, and the body goes in when its file arrives', async () => {
  setHtml({ isLoading: false, valueStatus: 'missing', value: undefined })
  await mount()
  expect(isLoadingShown()).toBe(false)
  expect(isEditorVisible()).toBe(true)
  expect(editor!.content).toBe('')

  const opened = editor
  await act(async () => setHtml({ isLoading: false, valueStatus: 'resolved', value: '<p>Arrived late</p>' }))
  expect(editor).toBe(opened)
  expect(editor!.content).toBe('<p>Arrived late</p>')
})

test('a body that arrives after the author typed leaves their edits', async () => {
  setHtml({ isLoading: false, valueStatus: 'missing', value: undefined })
  await mount()

  await act(async () => editor!.type('<p>Written meanwhile</p>'))
  await act(async () => setHtml({ isLoading: false, valueStatus: 'resolved', value: '<p>Arrived late</p>' }))
  expect(editor!.content).toBe('<p>Written meanwhile</p>')
})

test('a new post with no html row opens empty', async () => {
  setHtml({ isLoading: false })
  await mount()
  expect(isEditorVisible()).toBe(true)
  expect(editor!.content).toBe('')
})
