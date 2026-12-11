/**
 * Archive document (0174, 0177): the assembleArchive / extractBody round trip and the read
 * fallbacks.
 * Run: bun scripts/test-archive-document.ts  (from repo root)
 */
import assert from 'node:assert/strict'
import {
  archiveBody,
  archiveFeatureSrc,
  assembleArchive,
  normalizeFragment,
  postBodyHtml,
  sanitizeHtml,
  stripLeadingHead,
  type ArchiveHead,
} from '@permapress/imprint'
import { extractBody } from '../packages/imprint/src/archive'
import { replaceDataUrisInParsedHtml, replaceSeedPropertyRefsInHtml } from '@seedprotocol/sdk'
import { genBody, rng, WELL_FORMED } from './archive-bodies'

const head: ArchiveHead = {
  title: 'The Case for Paper',
  summary: 'Why a published page may never tint the reading surface.',
  authors: ['Maya Chen'],
  datePublished: '2026-03-12T12:00:00.000Z',
  featureImage: 'https://arweave.net/abc',
}

// --- The written document -------------------------------------------------

assert.equal(
  assembleArchive(head, '<p>The reading surface is paper.</p>'),
  [
    '<article class="h-entry">',
    '<header>',
    '<h1 class="p-name">The Case for Paper</h1>',
    '<p class="p-summary">Why a published page may never tint the reading surface.</p>',
    '<p><span class="p-author h-card">Maya Chen</span> · <time class="dt-published" datetime="2026-03-12T12:00:00.000Z">12 March 2026</time></p>',
    '<figure><img class="u-featured" src="https://arweave.net/abc" alt=""></figure>',
    '</header>',
    '<div class="e-content"><p>The reading surface is paper.</p></div>',
    '</article>',
  ].join('\n'),
)

// Empty fields omit their block; no head at all omits <header>.
assert.equal(
  assembleArchive({ title: '  ', authors: ['', ' '] }, '<p>x</p>'),
  '<article class="h-entry">\n<div class="e-content"><p>x</p></div>\n</article>',
)
assert.match(
  assembleArchive({ authors: ['A', 'B'] }, ''),
  /<p><span class="p-author h-card">A<\/span>, <span class="p-author h-card">B<\/span><\/p>/,
)
assert.match(assembleArchive({ datePublished: 'spring' }, ''), /<p><time class="dt-published">spring<\/time><\/p>/)
assert.match(
  assembleArchive({ title: 'A <b> & "c"', featureImage: 'x" onerror="y' }, ''),
  /<h1 class="p-name">A &lt;b&gt; &amp; &quot;c&quot;<\/h1>[\s\S]*src="x&quot; onerror=&quot;y"/,
)

// The byline the public page also draws is in <header>, not in the body (the 0093 gap).
assert.equal(extractBody(assembleArchive(head, '<p>Body.</p>')).html, '<p>Body.</p>')

// --- Normalizing (0177) ----------------------------------------------------

// The spec's parser decides what a body means; we store what it built.
assert.equal(normalizeFragment('<p>a</p></div><p>b</p>'), '<p>a</p><p>b</p>')
assert.equal(normalizeFragment('  <p>x</p>\n'), '<p>x</p>')
assert.equal(normalizeFragment('<p>Line<br />two</p>'), '<p>Line<br>two</p>')
assert.equal(
  normalizeFragment('<a href="/?a=1&amp;b=2">x</a>&nbsp;&amp;'),
  '<a href="/?a=1&amp;b=2">x</a>&nbsp;&amp;',
)
assert.equal(normalizeFragment('<!-- wp:paragraph --><p>x</p>'), '<!-- wp:paragraph --><p>x</p>')
assert.equal(normalizeFragment('<table><td>1</table>'), '<table><tbody><tr><td>1</td></tr></tbody></table>')
assert.equal(normalizeFragment('<svg><path/></svg>'), '<svg><path></path></svg>')
assert.equal(normalizeFragment('<body class="x"><p>t</p></body></html>'), '<p>t</p>')
// The parser eats one newline after <pre>; the stored form keeps the author's.
assert.equal(normalizeFragment('<pre>\n\nx</pre>'), '<pre>\n\nx</pre>')
assert.equal(normalizeFragment('<textarea>\nx</textarea>'), '<textarea>x</textarea>')
// Seed 5975 of the generated bodies, which escaped e-content under linkedom's parser.
{
  const body =
    '<li class="e-content"><li class="h-entry">x</li></li></article>\n<em>after</em>'
  assert.equal(extractBody(assembleArchive(head, body)).html, normalizeFragment(body))
  assert.match(normalizeFragment(body), /<em>after<\/em>$/)
}

// --- Round trip -----------------------------------------------------------

const bodies = [...WELL_FORMED]
const RUNS = Number(process.env.ARCHIVE_RUNS ?? 500)
for (let seed = 1; seed <= RUNS; seed++) bodies.push(genBody(rng(seed)))

bodies.forEach((body, index) => {
  const archiveHead: ArchiveHead = index % 3 === 0 ? {} : head
  const stored = normalizeFragment(body)
  const context = `body ${index}: ${JSON.stringify(body)}`

  assert.equal(normalizeFragment(stored), stored, `normalizeFragment is idempotent — ${context}`)

  const archive = assembleArchive(archiveHead, body)
  assert.ok(archive.endsWith(`<div class="e-content">${stored}</div>\n</article>`), context)

  // What a reader takes out of e-content is exactly what was stored: nothing leaked out of
  // e-content and nothing leaked in.
  assert.deepEqual(extractBody(archive), { html: stored, from: 'e-content' }, context)
  // The same as a browser reads it: a whole document, with a doctype or (on arweave.net,
  // where the bytes are served bare) in quirks mode.
  for (const page of [`<!DOCTYPE html><title>t</title>${archive}`, `<html><body>${archive}`]) {
    assert.deepEqual(extractBody(page), { html: stored, from: 'e-content' }, `${context} as a page`)
  }

  // When the SDK swaps a data: image or a seed:property/ placeholder for its Arweave URL,
  // it splices that attribute and keeps every other byte, a pre's leading newline included (0292).
  const DATA_URI = 'data:image/png;base64,iVBORw0KGgo='
  assert.equal(
    replaceDataUrisInParsedHtml(archive, new Map([[DATA_URI, 'https://arweave.net/x']])),
    archive,
    `${context} through the SDK's data: rewrite`,
  )
  assert.equal(
    replaceSeedPropertyRefsInHtml(archive, new Map([['featureImage', 'https://arweave.net/x']])),
    archive,
    `${context} through the SDK's placeholder rewrite`,
  )

  // An editor save with no change writes the same bytes.
  assert.equal(assembleArchive(archiveHead, extractBody(archive).html), archive, context)
})

// The sanitizer keeps the classes extraction reads.
{
  const archive = assembleArchive(head, '<p>Kept.</p>')
  assert.deepEqual(extractBody(sanitizeHtml(archive)), { html: '<p>Kept.</p>', from: 'e-content' })
}

// --- Reading archives we did not write ------------------------------------

// A quoted h-entry inside the body keeps its own e-content.
{
  const quoted =
    '<p>As she wrote:</p><blockquote class="h-cite h-entry"><div class="e-content"><p>Inner.</p></div></blockquote>'
  const got = extractBody(assembleArchive(head, quoted))
  assert.equal(got.html, quoted)
}
// e-content need not be a direct child of the h-entry.
assert.deepEqual(
  extractBody('<main><article class="h-entry"><h1 class="p-name">T</h1><section><div class="e-content"><p>B</p></div></section></article></main>'),
  { html: '<p>B</p>', from: 'e-content' },
)
assert.deepEqual(
  extractBody('<article itemscope><h1 itemprop="headline">T</h1><div itemprop="articleBody"><p>B</p></div></article>'),
  { html: '<p>B</p>', from: 'articleBody' },
)
assert.deepEqual(
  extractBody('<article><header><h1>T</h1></header><p>B</p><article><header>Q</header><p>q</p></article><footer>F</footer></article>'),
  { html: '<p>B</p><article><header>Q</header><p>q</p></article>', from: 'article' },
)
// Two articles side by side: nothing says which is the body.
assert.equal(extractBody('<article><p>1</p></article><article><p>2</p></article>').from, 'fragment')
// A body-only fragment (what posts held before 0174) is the body.
assert.deepEqual(extractBody('<h1>The Case for Paper</h1><p>B</p>'), {
  html: '<h1>The Case for Paper</h1><p>B</p>',
  from: 'fragment',
})
// The compositor still drops a leading twin from whatever extractBody returns (0093).
assert.equal(
  stripLeadingHead(sanitizeHtml(extractBody('<h1>The Case for Paper</h1><p>B</p>').html), {
    title: 'The Case for Paper',
  }),
  '<p>B</p>',
)
assert.deepEqual(extractBody(''), { html: '', from: 'fragment' })

// --- The body to edit or assemble again (0178) ----------------------------

// An h-entry's e-content is the body as stored, whatever the head says now.
{
  const archive = assembleArchive(head, '<h1>The Case for Paper</h1><p>Body.</p>')
  assert.equal(
    archiveBody(archive, { title: 'The Case for Paper' }),
    '<h1>The Case for Paper</h1><p>Body.</p>',
  )
}
// html from before 0174: a leading title and summary repeat moves into the header.
assert.equal(
  archiveBody(
    '<h1>The Case for  Paper</h1>\n<p>Why a published page may never tint the reading surface.</p><p>Body.</p>',
    head,
  ),
  '<p>Body.</p>',
)
// Curly and straight quotes compare equal; a near miss stays.
assert.equal(archiveBody('<h2>Maya’s “paper”</h2><p>B</p>', { title: 'Maya\'s "paper"' }), '<p>B</p>')
assert.equal(
  archiveBody('<h1>The Case for Paper, Again</h1><p>B</p>', head),
  '<h1>The Case for Paper, Again</h1><p>B</p>',
)
// Only at the very top, each at most once, and only the elements a head would be.
assert.equal(
  archiveBody('<p>Intro.</p><h1>The Case for Paper</h1>', head),
  '<p>Intro.</p><h1>The Case for Paper</h1>',
)
assert.equal(
  archiveBody('<h1>The Case for Paper</h1><h1>The Case for Paper</h1>', head),
  '<h1>The Case for Paper</h1>',
)
assert.equal(archiveBody('<div>The Case for Paper</div>', head), '<div>The Case for Paper</div>')
// A source's own article is kept whole: only extractBody's reading drops its header and footer.
assert.equal(
  archiveBody('<article><header><h1>T</h1></header><p>B</p><footer>F</footer></article>', { title: 'T' }),
  '<article><header><h1>T</h1></header><p>B</p><footer>F</footer></article>',
)
// Assembling from it is stable: a second Publish with the same fields writes the same bytes.
{
  const legacy = '<h1>The Case for Paper</h1><p>Body.</p>'
  const once = assembleArchive(head, archiveBody(legacy, head))
  assert.equal(assembleArchive(head, archiveBody(once, head)), once)
  assert.match(once, /<div class="e-content"><p>Body\.<\/p><\/div>/)
}

// postBodyHtml reads the body for every renderer.
assert.equal(postBodyHtml({ html: assembleArchive(head, '<p>B</p>') }), '<p>B</p>')
assert.equal(postBodyHtml({ html: '<p>Before 0174.</p>' }), '<p>Before 0174.</p>')
assert.equal(postBodyHtml({}), '')

// --- The feature block and the SDK's placeholder (0292) ---------------------------

{
  const TX = 'k0VIIPt2-Ys9uOAlDCv8ZRchoU8vQ0dqA1a5Wb8eT1g'
  const url = `https://arweave.net/raw/${TX}`
  const withRef = assembleArchive({ ...head, featureImage: 'seed:property/featureImage' }, '<pre>\n\nx</pre><p>B</p>')
  assert.match(withRef, /<figure><img class="u-featured" src="seed:property\/featureImage" alt=""><\/figure>/)
  assert.equal(archiveFeatureSrc(withRef), 'seed:property/featureImage')

  // What Publish seals: only the src changes. The pre keeps its newline, the body is the same.
  const sealed = replaceSeedPropertyRefsInHtml(withRef, new Map([['featureImage', url]]))
  assert.equal(sealed, withRef.replace('seed:property/featureImage', url))
  assert.equal(archiveFeatureSrc(sealed), url)
  assert.deepEqual(extractBody(sealed), extractBody(withRef))

  // A data: image in the body is spliced the same way.
  const DATA_URI = 'data:image/png;base64,iVBORw0KGgo='
  const withData = assembleArchive(head, `<pre>\nx</pre><img src="${DATA_URI}" alt="">`)
  assert.equal(
    replaceDataUrisInParsedHtml(withData, new Map([[DATA_URI, url]])),
    withData.replace(DATA_URI, url),
  )
}
// Only the entry's own head counts: not a u-featured in the body, nor in a quoted entry.
assert.equal(archiveFeatureSrc(assembleArchive({ title: 'T' }, '<img class="u-featured" src="b.jpg">')), undefined)
assert.equal(
  archiveFeatureSrc('<article class="h-entry"><blockquote class="h-entry"><img class="u-featured" src="q.jpg"></blockquote></article>'),
  undefined,
)
assert.equal(archiveFeatureSrc('<p>Before 0174.</p>'), undefined)

console.log(`test-archive-document: ok (${bodies.length} round trips)`)
