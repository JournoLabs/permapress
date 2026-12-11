/**
 * Shim for Node's os module in browser/Electron renderer.
 * os-browserify provides platform(), tmpdir(), etc. but NOT constants.errno.
 * tmp (via tmp-promise → @dha-team/arbundles_file) needs os.constants.errno.EBADF and ENOENT.
 * Named exports are required for `import { homedir } from 'os'` style bundles (e.g. drizzle-kit).
 */
import os from 'os-browserify/browser.js'

const errno = {
  EBADF: 9,
  ENOENT: 2,
}

const patched = {
  ...os,
  constants: {
    ...(os.constants ?? {}),
    errno,
  },
}

export const homedir = patched.homedir
export const platform = patched.platform
export const release = patched.release
export const tmpdir = patched.tmpdir
export const arch = patched.arch
export const type = patched.type
export const endianness = patched.endianness
export const hostname = patched.hostname
export const loadavg = patched.loadavg
export const uptime = patched.uptime
export const freemem = patched.freemem
export const totalmem = patched.totalmem
export const cpus = patched.cpus
export const networkInterfaces = patched.networkInterfaces
export const getNetworkInterfaces = patched.getNetworkInterfaces
export const EOL = patched.EOL

export default patched
