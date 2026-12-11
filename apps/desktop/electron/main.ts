import { app, BrowserWindow, ipcMain, Menu, net, protocol, session, shell } from 'electron'
import { mkdirSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'
import {
  startGatewayHyperSidecarIfConfigured,
  stopGatewayHyperSidecar,
} from './gatewayHyperSidecar'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// The built directory structure
//
// ├─┬─┬ dist
// │ │ └── index.html
// │ │
// │ ├─┬ dist-electron
// │ │ ├── main.js
// │ │ └── preload.mjs
// │
process.env.APP_ROOT = path.join(__dirname, '..')

// Suppress Electron CSP warning in dev only (Vite uses eval for HMR; packaged app has no warning)
if (process.env['VITE_DEV_SERVER_URL']) {
  process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true'
}

// 🚧 Use ['ENV_NAME'] avoid vite:define plugin - Vite@2.x
export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron')
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL
  ? path.join(__dirname, '../../packages/app/public')
  : RENDERER_DIST

// The packaged renderer is served from `app://permapress/`, not file://. file:// is an opaque
// origin: module workers (the sqlocal SQLite worker) fail to start there, and newer Electron no
// longer applies onHeadersReceived to file:// so the page isn't cross-origin isolated either.
const APP_SCHEME = 'app'
const APP_HOST = 'permapress'
const APP_URL = `${APP_SCHEME}://${APP_HOST}/index.html`

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
  },
])

let win: BrowserWindow | null

function createWindow() {
  win = new BrowserWindow({
    width: 1920,
    height: 1080,
    icon: path.join(process.env.APP_ROOT, 'resources', 'icon.png'),
    titleBarStyle: 'hidden',
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
    },
  })

  if (VITE_DEV_SERVER_URL) {
    win.webContents.on('context-menu', (event, params) => {
      event.preventDefault()
      const menu = Menu.buildFromTemplate([
        {
          label: 'Inspect Element',
          click: () => {
            win?.webContents.inspectElement(params.x, params.y)
          },
        },
        { type: 'separator' },
        { role: 'copy' },
        { role: 'cut' },
        { role: 'paste' },
        { role: 'selectAll' },
      ])
      menu.popup({ x: params.x, y: params.y })
    })
  }

  win.webContents.on('did-finish-load', () => {
    if (VITE_DEV_SERVER_URL) {
      win?.webContents.openDevTools()
    }
  })

  if (VITE_DEV_SERVER_URL) {
    // Clear renderer cache before load to avoid stale chunks and ensure fresh requests
    // (headers are applied to each response; 304 cached responses may bypass handler)
    win.webContents.session.clearCache()
    win.loadURL(VITE_DEV_SERVER_URL)
  } else {
    win.loadURL(APP_URL)
  }
}

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
    win = null
  }
})

app.on('activate', () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

// COOP + COEP for SQLite WASM OPFS. Only touch our app responses — injecting COEP onto
// every origin breaks third-party iframes (ERR_BLOCKED_BY_RESPONSE) and is unnecessary
// for cross-origin isolation (only the top-level document and its workers need COEP).
const ISOLATION_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'credentialless',
}

// Dev: the Vite server already sends these; re-apply in case a cached response lacks them.
function configureDevSessionHeaders(devServerUrl: string) {
  let devOrigin: string
  try {
    devOrigin = new URL(devServerUrl).origin
  } catch {
    return
  }

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const base = { ...(details.responseHeaders || {}) }
    let isAppResponse = false
    try {
      isAppResponse = new URL(details.url).origin === devOrigin
    } catch {
      isAppResponse = false
    }
    if (!isAppResponse) {
      callback({ responseHeaders: base })
      return
    }
    callback({
      responseHeaders: {
        ...base,
        'Cross-Origin-Opener-Policy': [ISOLATION_HEADERS['Cross-Origin-Opener-Policy']],
        'Cross-Origin-Embedder-Policy': [ISOLATION_HEADERS['Cross-Origin-Embedder-Policy']],
      },
    })
  })
}

// Packaged: serve RENDERER_DIST (inside app.asar) over `app://permapress/` with isolation headers.
function registerAppProtocol() {
  const root = path.resolve(RENDERER_DIST)

  protocol.handle(APP_SCHEME, async (request) => {
    const url = new URL(request.url)
    if (url.host !== APP_HOST) {
      return new Response('Not found', { status: 404 })
    }
    const pathname = decodeURIComponent(url.pathname)
    const filePath = path.resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`)
    if (filePath !== root && !filePath.startsWith(root + path.sep)) {
      return new Response('Forbidden', { status: 403 })
    }

    let response: Response
    try {
      response = await net.fetch(pathToFileURL(filePath).toString())
    } catch {
      return new Response('Not found', { status: 404 })
    }
    const headers = new Headers(response.headers)
    for (const [name, value] of Object.entries(ISOLATION_HEADERS)) {
      headers.set(name, value)
    }
    // instantiateStreaming requires the exact WASM MIME type.
    if (filePath.endsWith('.wasm')) {
      headers.set('Content-Type', 'application/wasm')
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    })
  })
}

app.on('before-quit', () => {
  void stopGatewayHyperSidecar()
})

app.whenReady().then(async () => {
  // Start Hyper sidecar before chdir so `@seedprotocol/gateway-hyper` resolves from the app tree.
  try {
    await startGatewayHyperSidecarIfConfigured()
  } catch (err) {
    console.error('[gateway-hyper] required sidecar failed to start:', err)
  }

  // @seedprotocol/sdk PathResolver may use process.cwd() for `.seed`. GUI-launched Electron
  // often starts with cwd `/`; anchor under userData like seed-protocol-desktop.
  const userDataPath = app.getPath('userData')
  const appDataRoot = path.join(userDataPath, 'permapress')
  mkdirSync(appDataRoot, { recursive: true })
  process.chdir(appDataRoot)
  if (!process.env.HOME) {
    process.env.HOME = app.getPath('home')
  }

  ipcMain.handle('fetch-text', async (_event, url: string) => {
    const response = await fetch(url)
    if (!response.ok) {
      throw new Error(`Failed to fetch: ${response.status} ${response.statusText}`)
    }
    return response.text()
  })

  ipcMain.handle('open-external-url', async (_event, url: string) => {
    const u = String(url)
    if (!/^https?:\/\//i.test(u)) {
      throw new Error('open-external-url: only http(s) URLs are allowed')
    }
    await shell.openExternal(u)
  })

  if (VITE_DEV_SERVER_URL) {
    configureDevSessionHeaders(VITE_DEV_SERVER_URL)
  } else {
    registerAppProtocol()
  }
  createWindow()
})
