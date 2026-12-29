import type { FC } from 'react'
import { NETWORK_PATH } from '@permapress/imprint'
import { siteBrand, type SiteBrand } from '../siteBrand'
import Wordmark from './Wordmark'

/** The host's beta call, in the footer and the masthead. */
export const APPLY_LINK = { label: 'Apply for the beta', href: '/#apply' }

/** The footer's link lists; the marketing footer prints the same ones. */
export const PRODUCT_LINKS = [
  { label: 'Network', href: NETWORK_PATH },
  { label: 'Publications', href: '/publications' },
  { label: 'Posts', href: '/posts' },
  { label: 'Identities', href: '/identities' },
  APPLY_LINK,
]

export const COMPANY_LINKS = [
  { label: 'About', href: '/about' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Careers', href: '/careers' },
  { label: 'Privacy', href: '/privacy' },
  { label: 'Terms', href: '/terms' },
]

const Link: FC<(typeof PRODUCT_LINKS)[number]> = ({ label, href }) => (
  <a href={href} className="text-[13.5px] text-ink-2 no-underline hover:text-ink hover:underline">
    {label}
  </a>
)

const Column: FC<{ heading: string; links: typeof PRODUCT_LINKS }> = ({ heading, links }) => (
  <div>
    <h2 className="text-[13.5px] font-semibold text-ink">{heading}</h2>
    <ul className="mt-4 space-y-2.5">
      {links.map((link) => (
        <li key={link.href}>
          <Link {...link} />
        </li>
      ))}
    </ul>
  </div>
)

const DIRECTORY_LINKS = PRODUCT_LINKS.filter((link) => link !== APPLY_LINK)

/** A named site's footer: its name, its directories if it has them, and the credit if it keeps it. */
const BrandFooter: FC<{ brand: SiteBrand }> = ({ brand }) => (
  <footer className="mt-auto pt-16">
    <div className="border-t border-[color:var(--rule)]">
      <div className="px-5 py-12 sm:px-8">
        <div className="mx-auto flex max-w-5xl flex-col items-start gap-6 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between">
          <a
            href={brand.homeHref}
            className="inline-flex max-w-full items-center"
            aria-label={`${brand.name} home`}
          >
            <Wordmark height={13} />
          </a>
          {brand.directories ? (
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              {DIRECTORY_LINKS.map((link) => (
                <li key={link.href}>
                  <Link {...link} />
                </li>
              ))}
            </ul>
          ) : null}
          {brand.credit ? <Link label="Built with PermaPress" href="https://permapress.xyz" /> : null}
        </div>
      </div>
    </div>
  </footer>
)

const PermaPressFooter: FC = () => (
  <footer className="mt-auto pt-16">
    <div className="border-t border-[color:var(--rule)]">
      <div className="px-5 py-12 sm:px-8">
        <div className="mx-auto grid max-w-5xl gap-10 sm:grid-cols-3 sm:gap-12">
          <div>
            <a href={NETWORK_PATH} className="inline-flex items-center" aria-label="PermaPress home">
              <Wordmark height={13} />
            </a>
          </div>
          <Column heading="Product" links={PRODUCT_LINKS} />
          <Column heading="Company" links={COMPANY_LINKS} />
        </div>
      </div>
    </div>
  </footer>
)

/** The host footer is chrome: one hairline, no tint (principle 06, 0096). */
const HostFooter: FC = () => {
  const brand = siteBrand()
  return brand ? <BrandFooter brand={brand} /> : <PermaPressFooter />
}

export default HostFooter
