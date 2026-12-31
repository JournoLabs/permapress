/**
 * Renders the public web tier on one deployment and fails if a page is broken, before readers
 * see it (0218). Run by the staging deploy after the Reader is up, and by scripts/promote between
 * deploying the Reader and promoting it.
 *
 *   node scripts/smoke-public-pages.mjs <origin>
 *
 * Vercel's deployment URLs are behind Deployment Protection, so set
 * VERCEL_AUTOMATION_BYPASS_SECRET (the Reader project's Protection Bypass for Automation secret).
 *
 * A status code is not enough. Astro streams the page, so an error thrown while rendering lands
 * in a 200 response as the text "Internal server error", and the document never closes. That is
 * how Seed 0.7.9 took down /network on 2026-10-22. Each page must be a 200 that reaches </html>
 * without that text.
 *
 * The indexes must also list at least one post, publication and identity, and one of each is
 * rendered. A read that quietly returns nothing (an unconfigured Seed client falls back to its
 * defaults without an error) shows as an empty index, not a crash. Staging and production attest
 * on the same chain, so both always have records.
 *
 * The publication's and the identity's share image must be a PNG. A page names its image without
 * drawing it, so a Reader that can't load the renderer still serves every page.
 */

const origin = process.argv[2]?.replace(/\/$/, '')
if (!origin) {
  console.error('Usage: node scripts/smoke-public-pages.mjs <origin>')
  process.exit(1)
}

const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET?.trim()
const headers = bypass ? { 'x-vercel-protection-bypass': bypass } : {}
// A cold render reads EAS and Arweave; /posts takes a few seconds on a warm instance. Longer than
// the Reader's maxDuration (apps/reader/astro.config.mjs), so Vercel's timeout is the one we see.
const TIMEOUT_MS = 120_000
const MAX_DURATION = "the Reader's maxDuration in apps/reader/astro.config.mjs"

/** Same route shapes as scripts/probe-public-pages.ts. */
const KINDS = [
  { kind: 'post', index: '/posts', pattern: /^\/posts\/[^/]+$|^\/[a-z0-9-]+-[0-9a-f]{8}\/[^/]+$/ },
  { kind: 'publication', index: '/publications', pattern: /^\/[a-z0-9-]+-[0-9a-f]{8}$/ },
  { kind: 'identity', index: '/identities', pattern: /^\/identities\/[^/]+$/ },
]

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

const failures = []

async function render(route) {
  let res
  const started = Date.now()
  try {
    res = await fetch(origin + route, { headers, redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch (error) {
    const cause = error.cause?.code ? ` (${error.cause.code})` : ''
    failures.push(`${route}: ${error.name === 'TimeoutError' ? `no response in ${TIMEOUT_MS / 1000}s` : error.message + cause}`)
    return null
  }
  const html = await res.text().catch((error) => {
    failures.push(`${route}: the body stopped mid-stream (${error.message})`)
    return null
  })
  if (html === null) return null

  if (res.status >= 300 && res.status < 400) {
    const to = res.headers.get('location') ?? ''
    failures.push(
      to.includes('vercel.com/sso')
        ? `${route}: redirected to Vercel's login. Set VERCEL_AUTOMATION_BYPASS_SECRET.`
        : `${route}: ${res.status} redirect to ${to}`,
    )
    return null
  }
  const seconds = Math.round((Date.now() - started) / 1000)
  // A function that runs past maxDuration gets a 504 if it hasn't sent anything yet. If Astro has
  // already streamed the head, the 200 stands and the body stops short, with no header to say why.
  if (res.headers.get('x-vercel-error') === 'FUNCTION_INVOCATION_TIMEOUT') {
    failures.push(`${route}: ${res.status}, the render ran past ${MAX_DURATION} (${seconds}s)`)
  } else if (res.status !== 200) failures.push(`${route}: ${res.status}`)
  else if (html.includes('Internal server error')) failures.push(`${route}: 200, but rendering failed partway`)
  else if (!html.trimEnd().endsWith('</html>')) {
    failures.push(
      `${route}: 200, but the document never closes after ${seconds}s. If that matches ${MAX_DURATION}, the render ran out of time`,
    )
  }
  else {
    console.log(`✓ ${route}`)
    return html
  }
  return null
}

function firstHref(html, pattern) {
  for (const [, href] of html.matchAll(/href="(\/[^"#?]+)"/g)) {
    if (pattern.test(href)) return href
  }
  return null
}

/**
 * Requests the share image a page names, from this deployment: the page gives its address on the
 * site's own domain, which another deployment may be serving.
 */
async function renderShareImage(route, html) {
  const image = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1]
  const path = image && new URL(image, origin).pathname
  if (!path?.startsWith('/og/')) {
    failures.push(`${route}: names no share image of its own (${image ?? 'no og:image'})`)
    return
  }
  try {
    const res = await fetch(origin + path, { headers, redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) })
    const bytes = Buffer.from(await res.arrayBuffer())
    if (res.status !== 200) failures.push(`${path}: ${res.status}, the share image of ${route}`)
    else if (!bytes.subarray(0, 8).equals(PNG_SIGNATURE)) failures.push(`${path}: 200, but not a PNG`)
    else console.log(`✓ ${path}`)
  } catch (error) {
    failures.push(`${path}: ${error.name === 'TimeoutError' ? `no response in ${TIMEOUT_MS / 1000}s` : error.message}`)
  }
}

await render('/network')
for (const { kind, index, pattern } of KINDS) {
  const html = await render(index)
  if (html === null) continue
  const href = firstHref(html, pattern)
  if (href) {
    const page = await render(href)
    if (page !== null && kind !== 'post') await renderShareImage(href, page)
  } else failures.push(`${index}: lists no ${kind}, so its reads returned nothing`)
}

if (failures.length > 0) {
  console.error(`\n✗ ${origin}\n${failures.map((f) => `  ${f}`).join('\n')}`)
  process.exit(1)
}
console.log(`✓ the public pages render on ${origin}`)
