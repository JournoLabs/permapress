/**
 * Regression tests for `sanitizeHtml` (packages/imprint/src/sanitize.*.ts).
 * It once returned its input unchanged: DOMPurify on a linkedom window is unsupported.
 *
 * Covers both builds of `#sanitize`:
 *   - server  (sanitize-html) — what `@permapress/imprint` resolves to under Bun / Node / SSR
 *   - browser (DOMPurify)     — loaded here against a jsdom window, DOMPurify's supported DOM
 * Every output is re-parsed with jsdom and checked for live script, as a browser would see it.
 *
 * Run (from repo root):
 *   bun scripts/test-sanitize-html.ts
 *   tsx scripts/test-sanitize-html.ts
 */
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { sanitizeHtml as publicSanitize } from '@permapress/imprint'
import { sanitizeHtml as serverSanitize } from '../packages/imprint/src/sanitize.server'

const runtime = typeof (globalThis as { Bun?: unknown }).Bun !== 'undefined' ? 'bun' : 'node'

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>')
;(globalThis as { window?: unknown }).window = dom.window
const { sanitizeHtml: browserSanitize } = await import('../packages/imprint/src/sanitize.browser')

/** Parse like a browser and report anything that could run script. */
function liveScript(html: string): string[] {
  const doc = new JSDOM(`<!DOCTYPE html><html><body>${html}</body></html>`).window.document
  const found: string[] = []
  for (const el of Array.from(doc.querySelectorAll('*'))) {
    const tag = el.tagName.toLowerCase()
    if (['script', 'iframe', 'object', 'embed', 'style', 'base', 'meta', 'form', 'svg', 'math'].includes(tag)) {
      found.push(`<${tag}>`)
    }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase()
      if (name.startsWith('on')) found.push(`${tag}[${name}]`)
      if (name === 'style') found.push(`${tag}[style]`)
      if (['href', 'src', 'srcset', 'cite', 'action', 'formaction', 'xlink:href'].includes(name)) {
        // Browsers drop control characters and spaces before reading a URL's scheme.
        // eslint-disable-next-line no-control-regex
        const v = attr.value.replace(/[\u0000- ]/g, '').toLowerCase()
        if (/^(javascript|vbscript):/.test(v)) found.push(`${tag}[${name}=${attr.value}]`)
        if (v.startsWith('data:') && !(tag === 'img' && name === 'src')) {
          found.push(`${tag}[${name}=data:]`)
        }
      }
    }
  }
  return found
}

const ATTACKS: string[] = [
  '<p>a</p><script>alert(1)</script><img src=x onerror="alert(1)">',
  '<SCRIPT SRC=//evil.example/x.js></SCRIPT>',
  '<script>alert(1)',
  '<img src=x OnErRoR=alert(1)>',
  '<p onclick="alert(1)" onmouseover=alert(1)>hi</p>',
  '<body onload=alert(1)>',
  '<a href="javascript:alert(1)">x</a>',
  '<a href="JaVaScRiPt:alert(1)">x</a>',
  '<a href=" javascript:alert(1)">x</a>',
  '<a href="java\tscript:alert(1)">x</a>',
  '<a href="&#106;avascript:alert(1)">x</a>',
  '<a href="&#x6A;&#x61;&#x76;&#x61;&#x73;&#x63;&#x72;&#x69;&#x70;&#x74;&#x3A;alert(1)">x</a>',
  '<a href="vbscript:msgbox(1)">x</a>',
  '<a href="data:text/html,<script>alert(1)</script>">x</a>',
  // data: is allowed on img only; DOMPurify's own default list also takes source (and media tags).
  '<picture><source src="data:text/html;base64,PHNjcmlwdD4="><img src="/x.png"></picture>',
  '<p><source src=" data:text/html,x"></p>',
  '<img src="javascript:alert(1)">',
  '<img srcset="javascript:alert(1) 1x">',
  '<blockquote cite="javascript:alert(1)">q</blockquote>',
  '<iframe src="https://evil.example"></iframe>',
  '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
  '<object data="javascript:alert(1)"></object><embed src="x.swf">',
  '<svg onload=alert(1)><circle /></svg>',
  '<svg><script>alert(1)</script></svg>',
  '<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>',
  '<style>body{background:url(javascript:alert(1))}</style>',
  '<p style="background:url(javascript:alert(1))">s</p>',
  '<form action="javascript:alert(1)"><button formaction="javascript:alert(1)">b</button></form>',
  '<base href="javascript:alert(1)//">',
  '<meta http-equiv="refresh" content="0;url=javascript:alert(1)">',
  '<noscript><p title="</noscript><img src=x onerror=alert(1)>"></noscript>',
  '<template><img src=x onerror=alert(1)></template>',
  '<textarea><img src=x onerror=alert(1)></textarea>',
  '<title><img src=x onerror=alert(1)></title>',
  '<details open ontoggle=alert(1)><summary>s</summary></details>',
  '<a href="https://ok.example" target="_blank" onfocus=alert(1) autofocus>x</a>',
  '<img src=x onerror=alert(1)//',
  '<!--<img src=x onerror=alert(1)>-->',
  '<![CDATA[<img src=x onerror=alert(1)>]]>',
  '<div><p></div><img src=x onerror=alert(1)></p>',
]

// The archive document (0174) relies on these surviving.
const KEEP = `<article class="h-entry">
<header><h1 class="p-name" itemprop="headline">Title</h1>
<time class="dt-published" datetime="2026-10-08T12:00:00Z">8 Oct</time></header>
<section class="e-content"><p>Body <a href="https://example.com/a" rel="noopener">link</a>
<a href="mailto:a@example.com">mail</a> <a href="/relative">rel</a></p>
<figure><img src="https://arweave.net/abc" alt="Alt text" width="10" height="10"><figcaption>Cap</figcaption></figure>
<aside>Aside</aside><nav>Nav</nav></section>
<footer><a class="u-url" href="https://permapress.xyz/p">perm</a></footer></article>
<main><p id="fnref1"><a href="#fn1">1</a></p><ol><li id="fn1">Note</li></ol></main>
<img src="data:image/png;base64,iVBORw0KGgo=" alt="inline">`

const IMPLS = [
  ['public (@permapress/imprint)', publicSanitize],
  ['server (sanitize-html)', serverSanitize],
  ['browser (DOMPurify + jsdom)', browserSanitize],
] as const

let checks = 0
for (const [name, sanitize] of IMPLS) {
  for (const attack of ATTACKS) {
    const out = sanitize(attack)
    assert.deepEqual(liveScript(out), [], `${name}: live script survived\n  in:  ${attack}\n  out: ${out}`)
    assert.ok(!/<script/i.test(out), `${name}: <script> survived\n  in: ${attack}\n  out: ${out}`)
    assert.ok(!/\son[a-z]+\s*=/i.test(out.replace(/>[^<]*</g, '><')), `${name}: on* attribute in ${out}`)
    assert.ok(!/javascript:/i.test(out.replace(/>[^<]*</g, '><')), `${name}: javascript: URL in ${out}`)
    checks += 4
  }

  // The original bug: the input came back byte-for-byte.
  const repro = '<p>a</p><script>alert(1)</script><img src=x onerror="alert(1)">'
  assert.notEqual(sanitize(repro), repro, `${name}: returned input unchanged`)
  assert.equal(sanitize(''), '', `${name}: empty string`)

  const kept = new JSDOM(`<body>${sanitize(KEEP)}</body>`).window.document
  const q = (sel: string) => kept.querySelector(sel)
  for (const sel of ['article.h-entry', 'header', 'footer', 'section.e-content', 'aside', 'nav', 'main', 'figure', 'figcaption']) {
    assert.ok(q(sel), `${name}: lost ${sel}`)
  }
  assert.equal(q('h1')?.getAttribute('class'), 'p-name', `${name}: lost h1 class`)
  assert.equal(q('h1')?.getAttribute('itemprop'), 'headline', `${name}: lost itemprop`)
  assert.equal(q('time')?.getAttribute('datetime'), '2026-10-08T12:00:00Z', `${name}: lost datetime`)
  assert.equal(q('a.u-url')?.getAttribute('href'), 'https://permapress.xyz/p', `${name}: lost href`)
  assert.equal(q('a[href^="mailto:"]')?.getAttribute('href'), 'mailto:a@example.com', `${name}: lost mailto`)
  assert.equal(q('a[href="/relative"]')?.textContent, 'rel', `${name}: lost relative href`)
  assert.equal(q('figure img')?.getAttribute('src'), 'https://arweave.net/abc', `${name}: lost src`)
  assert.equal(q('figure img')?.getAttribute('alt'), 'Alt text', `${name}: lost alt`)
  assert.ok(q('img[src^="data:image/png"]'), `${name}: lost data: img`)
  // Footnotes keep working, namespaced so they cannot clobber page globals.
  assert.equal(q('li')?.id, 'user-content-fn1', `${name}: id not prefixed`)
  assert.equal(q('main p a')?.getAttribute('href'), '#user-content-fn1', `${name}: fragment not prefixed`)
  assert.equal(sanitize(sanitize('<p id="x">x</p>')), sanitize('<p id="x">x</p>'), `${name}: not idempotent`)
  checks += 21
}

console.log(`test-sanitize-html (${runtime}): ${checks} checks passed`)
