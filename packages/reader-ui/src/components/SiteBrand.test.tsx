import { afterEach, describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { configureSiteBrand, type SiteBrand } from '../siteBrand'
import HostFooter from './HostFooter'
import HostMasthead from './HostMasthead'
import Masthead from './Masthead'

// The app's Preview and another site draw these too, so with no brand the HTML stays as it was.
const FOOTER = '<footer class="mt-auto pt-16"><div class="border-t border-[color:var(--rule)]"><div class="px-5 py-12 sm:px-8"><div class="mx-auto grid max-w-5xl gap-10 sm:grid-cols-3 sm:gap-12"><div><a href="/network" class="inline-flex items-center" aria-label="PermaPress home"><span class="inline-block shrink-0 font-bold tracking-[-0.02em] text-[color:var(--ink)] text-[13px] leading-none" aria-label="PermaPress">PermaPress</span></a></div><div><h2 class="text-[13.5px] font-semibold text-ink">Product</h2><ul class="mt-4 space-y-2.5"><li><a href="/network" class="text-[13.5px] text-ink-2 no-underline hover:text-ink hover:underline">Network</a></li><li><a href="/publications" class="text-[13.5px] text-ink-2 no-underline hover:text-ink hover:underline">Publications</a></li><li><a href="/posts" class="text-[13.5px] text-ink-2 no-underline hover:text-ink hover:underline">Posts</a></li><li><a href="/identities" class="text-[13.5px] text-ink-2 no-underline hover:text-ink hover:underline">Identities</a></li><li><a href="/#apply" class="text-[13.5px] text-ink-2 no-underline hover:text-ink hover:underline">Apply for the beta</a></li></ul></div><div><h2 class="text-[13.5px] font-semibold text-ink">Company</h2><ul class="mt-4 space-y-2.5"><li><a href="/about" class="text-[13.5px] text-ink-2 no-underline hover:text-ink hover:underline">About</a></li><li><a href="/pricing" class="text-[13.5px] text-ink-2 no-underline hover:text-ink hover:underline">Pricing</a></li><li><a href="/careers" class="text-[13.5px] text-ink-2 no-underline hover:text-ink hover:underline">Careers</a></li><li><a href="/privacy" class="text-[13.5px] text-ink-2 no-underline hover:text-ink hover:underline">Privacy</a></li><li><a href="/terms" class="text-[13.5px] text-ink-2 no-underline hover:text-ink hover:underline">Terms</a></li></ul></div></div></div></div></footer>'
const HOST_MASTHEAD = '<header class="h-14 border-b border-[color:var(--rule)] bg-[color:var(--paper)]"><div class="flex h-full items-center justify-between px-5 sm:px-8"><a href="/network" class="flex items-center" aria-label="PermaPress home"><span class="inline-block shrink-0 font-bold tracking-[-0.02em] text-[color:var(--ink)] text-[15px] leading-none" aria-label="PermaPress">PermaPress</span></a><a href="/#apply" class="shrink-0 text-[13.5px] font-semibold text-[color:var(--ink-2)] no-underline hover:text-[color:var(--ink)]">Apply for the beta</a></div></header>'
const TITLE_MASTHEAD = '<header class="h-14 border-b border-[color:var(--rule)] bg-[color:var(--paper)]"><div class="flex h-full items-center justify-between px-5 sm:px-8"><span class="flex min-w-0 items-center gap-2.5 text-[color:var(--ink)]"><span class="inline-flex shrink-0 items-center justify-center overflow-hidden bg-[var(--mark-ground)] font-bold leading-none text-white" style="width:28px;height:28px;border-radius:7px;font-size:12px;--mark-ground:var(--pub-6)" aria-hidden="true">L</span><span class="truncate text-[15px] font-bold tracking-[-0.01em]">The Ledger</span></span><a href="/#apply" class="shrink-0 text-[13.5px] font-semibold text-[color:var(--ink-2)] no-underline hover:text-[color:var(--ink)]">Apply for the beta</a></div></header>'

const OWNER: SiteBrand = {
  name: 'Example Words',
  homeHref: '/',
  logoUrl: null,
  directories: false,
  credit: true,
}

const titleMasthead = () =>
  renderToStaticMarkup(
    <Masthead
      variant="publication"
      publicationName="The Ledger"
      openAppHref="/#apply"
      openAppLabel="Apply for the beta"
    />,
  )

/** Both headers and the footer, as one page draws them. */
const chrome = (brand: Partial<SiteBrand> = {}) => {
  configureSiteBrand({ ...OWNER, ...brand })
  return {
    header: renderToStaticMarkup(<HostMasthead />),
    title: titleMasthead(),
    footer: renderToStaticMarkup(<HostFooter />),
  }
}

const hrefs = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1])
const DIRECTORIES = ['/network', '/publications', '/posts', '/identities']

afterEach(() => configureSiteBrand(null))

describe('with no site brand', () => {
  test('the footer and both headers are as before', () => {
    expect(renderToStaticMarkup(<HostFooter />)).toBe(FOOTER)
    expect(renderToStaticMarkup(<HostMasthead />)).toBe(HOST_MASTHEAD)
    expect(titleMasthead()).toBe(TITLE_MASTHEAD)
  })

  test('configuring null puts PermaPress back', () => {
    chrome()
    configureSiteBrand(null)
    expect(renderToStaticMarkup(<HostFooter />)).toBe(FOOTER)
    expect(renderToStaticMarkup(<HostMasthead />)).toBe(HOST_MASTHEAD)
  })
})

describe("an owner's site", () => {
  test('the header and footer print its name and link its home', () => {
    const { header, footer } = chrome()
    for (const html of [header, footer]) {
      expect(html).toContain('>Example Words</span>')
      expect(html).toContain('aria-label="Example Words home"')
    }
    expect(hrefs(header)).toEqual(['/'])
  })

  test("has none of the host's beta, company or app links", () => {
    const { header, title, footer } = chrome()
    expect(header + title + footer).not.toMatch(/Apply for the beta|Pricing|Company|Open PermaPress|#apply/)
    expect(hrefs(title)).toEqual([])
    expect(title).toContain('The Ledger')
  })

  test('with titles the footer has no directory links, and one outside link', () => {
    const { footer } = chrome()
    expect(hrefs(footer)).toEqual(['/', 'https://permapress.xyz'])
    expect(footer).toContain('>Built with PermaPress</a>')
  })

  test('with directories the footer has the four links', () => {
    const { header, footer } = chrome({ homeHref: '/network', directories: true })
    expect(hrefs(header)).toEqual(['/network'])
    expect(hrefs(footer)).toEqual(['/network', ...DIRECTORIES, 'https://permapress.xyz'])
    for (const label of ['Network', 'Publications', 'Posts', 'Identities']) {
      expect(footer).toContain(`>${label}</a>`)
    }
  })

  test('with the credit off, nothing names PermaPress', () => {
    const { header, title, footer } = chrome({ credit: false, directories: true })
    expect(header + title + footer).not.toContain('PermaPress')
    expect(header + title + footer).not.toContain('permapress.xyz')
  })

  test('a logo is the header, with the name as its alternative text', () => {
    const { header, footer } = chrome({ logoUrl: '/branding/logo.svg' })
    expect(header).toMatch(/<a href="\/"[^>]*><img [^>]*src="\/branding\/logo.svg"[^>]*alt="Example Words"/)
    expect(header).not.toContain('>Example Words<')
    expect(footer).toContain('>Example Words</span>')
  })

  test('the name is escaped', () => {
    const { header, footer } = chrome({ name: 'Ink <& Co>' })
    for (const html of [header, footer]) {
      expect(html).toContain('>Ink &lt;&amp; Co&gt;</span>')
      expect(html).not.toContain('<& Co>')
    }
  })
})
