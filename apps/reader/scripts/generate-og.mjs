/**
 * Compose the host OG card (`public/og.png`) from the shipping mark + Geist.
 * Run: bun apps/reader/scripts/generate-og.mjs
 */
import { mkdir, writeFile, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const publicDir = join(root, 'public')
const tmpDir = join(root, '.og-tmp')
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const geist = Buffer.from(
  await Bun.file(join(root, 'src/assets/fonts/Geist-Variable.woff2')).arrayBuffer(),
).toString('base64')
const mark = Buffer.from(await Bun.file(join(publicDir, 'mark.png')).arrayBuffer()).toString(
  'base64',
)

const face = `
@font-face {
  font-family: Geist;
  src: url(data:font/woff2;base64,${geist}) format('woff2-variations');
  font-weight: 100 900;
  font-style: normal;
}
`

function card({ width, height }) {
  const markPx = 68
  const namePx = 50
  const linePx = 21
  const afterLockup = 28

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  ${face}
  html, body {
    margin: 0;
    width: ${width}px;
    height: ${height}px;
    overflow: hidden;
    background: #140E14;
  }
  .stage {
    position: relative;
    width: ${width}px;
    height: ${height}px;
    display: flex;
    align-items: center;
    justify-content: center;
    background:
      radial-gradient(1150px 700px at 18% -14%, rgba(192, 38, 211, 0.22), rgba(20, 14, 20, 0) 66%),
      #140E14;
  }
  .block {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .lockup {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    gap: 18px;
  }
  .mark {
    width: ${markPx}px;
    height: ${markPx}px;
    display: block;
    filter: brightness(0) invert(1);
  }
  .name {
    margin: 0;
    color: #fff;
    font-family: Geist, ui-sans-serif, system-ui, sans-serif;
    font-size: ${namePx}px;
    font-weight: 600;
    letter-spacing: -0.03em;
    line-height: 1;
  }
  .line {
    margin: ${afterLockup}px 0 0;
    color: #E2DEE3;
    font-family: Geist, ui-sans-serif, system-ui, sans-serif;
    font-size: ${linePx}px;
    font-weight: 450;
    letter-spacing: 0.01em;
    word-spacing: 0.08em;
    line-height: 1.2;
  }
</style>
</head>
<body>
  <div class="stage">
    <div class="block">
      <div class="lockup">
        <img class="mark" src="data:image/png;base64,${mark}" alt="" />
        <p class="name">PermaPress</p>
      </div>
      <p class="line">An escape hatch for walled gardens</p>
    </div>
  </div>
</body>
</html>`
}

function shot(htmlPath, pngPath, width, height) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      chrome,
      [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        '--no-first-run',
        '--no-default-browser-check',
        `--window-size=${width},${height}`,
        '--force-device-scale-factor=2',
        '--virtual-time-budget=4000',
        `--screenshot=${pngPath}`,
        htmlPath,
      ],
      { stdio: 'inherit' },
    )
    child.on('exit', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`Chrome exited ${code} for ${pngPath}`))
    })
    child.on('error', reject)
  })
}

await mkdir(tmpDir, { recursive: true })

const landscapeHtml = join(tmpDir, 'og.html')
await writeFile(landscapeHtml, card({ width: 1200, height: 630 }))

const landscapeOut = join(publicDir, 'og.png')

await shot(`file://${landscapeHtml}`, landscapeOut, 1200, 630)
await rm(tmpDir, { recursive: true, force: true })

console.log(`wrote ${landscapeOut}`)
