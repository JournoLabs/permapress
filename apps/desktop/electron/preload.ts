import { ipcRenderer, contextBridge } from 'electron'

// The renderer's only way into the main process: one function per `ipcMain.handle` channel.
contextBridge.exposeInMainWorld('desktop', {
  fetchText: (url: string): Promise<string> => ipcRenderer.invoke('fetch-text', url),
  openExternal: (url: string): Promise<void> => ipcRenderer.invoke('open-external-url', url),
})
contextBridge.exposeInMainWorld('ENV', {
  ARWEAVE_GATEWAY: process.env.ARWEAVE_GATEWAY,
  ARWEAVE_HOST: process.env.ARWEAVE_HOST,
  THIRDWEB_CLIENT_ID: process.env.THIRDWEB_CLIENT_ID,
  SEED_GATEWAY_TRANSPORT: process.env.SEED_GATEWAY_TRANSPORT,
  // Public host origin for View page, or `none` (0182); see helpers/publicHost.ts.
  PUBLIC_HOST: process.env.PUBLIC_HOST,
  // Chain profile overrides (`CHAIN`, `CHAIN_ID`, `CHAIN_RPC_URL`, …); see helpers/chain.ts.
  ...Object.fromEntries(
    Object.entries(process.env).filter(([key]) => key === 'CHAIN' || key.startsWith('CHAIN_')),
  ),
})
