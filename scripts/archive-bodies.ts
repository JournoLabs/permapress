/**
 * Generated post bodies for the archive document tests (0174, 0177). Shared by
 * test-archive-document.ts and gen-derive-assemble-parity.ts, so the parity fixture and
 * the round-trip test exercise the same bodies.
 */

/** mulberry32: a reproducible stream, so a failing seed can be replayed. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TEXT = ['Paper', 'a &amp; b', '&lt;tag&gt;', 'café', '&nbsp;', ' ', '“quoted”', '1 < 2', 'x > y']
const BLOCK = ['p', 'div', 'section', 'blockquote', 'ul', 'li', 'h1', 'h2', 'figure', 'header', 'footer', 'article', 'DIV', 'table', 'td', 'svg']
const INLINE = ['a', 'em', 'strong', 'span', 'code']
const CLASSES = ['', 'e-content', 'h-entry', 'h-card', 'p-name', 'u-featured', 'note', 'e-content note']
// Fragments the editor, an import or a feed could plausibly hand us, malformed ones included.
const RAW = [
  '<br>',
  '<br />',
  '<img src="https://arweave.net/x?a=1&amp;b=2" alt="">',
  '<hr/>',
  '<div/>',
  '</div>',
  '</ div>',
  '</DIV >',
  '</article>',
  '</body>',
  '<body class="x">',
  '</html>',
  '</p>',
  '</>',
  '<p>unclosed',
  '<!-- wp:paragraph -->',
  '<!-->',
  '<!-- a --!> </div> -->',
  '<!DOCTYPE html>',
  '<?php echo 1 ?>',
  '<![CDATA[ x > </div> ]]>',
  '<script>var s = "</div>"</script>',
  '<script>if (a < b) go()</script>',
  '<script><!--<script></script></div>',
  '<style>p > a { color: red }</style>',
  '<svg><style></div></style></svg>',
  '<title>T</title>',
  '<textarea></div></textarea>',
  '<xmp><b></b></xmp>',
  '<iframe src="https://example.com/embed"></iframe>',
  '<iframe><div title="</iframe>"></div></iframe>',
  '<noscript><img src="pixel.gif"></noscript>',
  '<plaintext>',
  '<pre>  keep\n  spacing  </pre>',
  '<a title="1 > 0" href=/x/>x</a>',
  '<table><tr><td>1</table>',
  '<div class="unterminated',
  '<em',
  '<',
  '< p>',
]

export function genBody(next: () => number, depth = 0): string {
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(next() * list.length)]!
  const count = 1 + Math.floor(next() * 4)
  const parts: string[] = []
  for (let i = 0; i < count; i++) {
    const roll = next()
    if (roll < 0.25 || depth > 3) parts.push(pick(TEXT))
    else if (roll < 0.45) parts.push(pick(RAW))
    else if (roll < 0.6) {
      const tag = pick(INLINE)
      parts.push(`<${tag} href="/x?a=1&amp;b=2">${pick(TEXT)}</${tag}>`)
    } else {
      const tag = pick(BLOCK)
      const cls = pick(CLASSES)
      const attr = cls ? ` class="${cls}"` : ''
      parts.push(`<${tag}${attr}>${genBody(next, depth + 1)}</${tag}>`)
    }
  }
  return parts.join(next() < 0.5 ? '' : '\n')
}

/** Bodies as real feeds write them. Each is well-formed, so balancing must not touch it. */
export const WELL_FORMED = [
  '<p>The reading surface is paper.</p>',
  '<!-- wp:paragraph -->\n<p>Gutenberg&nbsp;keeps its comments.</p>\n<!-- /wp:paragraph -->',
  '<p>Line one<br />line two<br>line three</p>',
  '<p><a href="https://example.com/?a=1&amp;b=2" rel="noopener">Link</a> &amp; more</p>',
  '<figure class="kg-card"><img src="https://example.com/a.jpg" alt="A &quot;quote&quot;" loading="lazy"><figcaption>Caption</figcaption></figure>',
  '<UL><LI>Upper</LI><LI>case</LI></UL>',
  '<pre><code>if (a &lt; b) { return }\n</code></pre>',
  '<blockquote class="twitter-tweet"><p>Embed</p></blockquote><script async src="https://platform.twitter.com/widgets.js"></script>',
  '<iframe width="560" height="315" src="https://www.youtube.com/embed/x" allowfullscreen></iframe>',
  '<svg viewBox="0 0 10 10"><path d="M0 0L10 10"/></svg>',
  '<p>1 < 2 and 3 > 2</p>',
  '<table><tbody><tr><td>1</td></tr></tbody></table>',
]
