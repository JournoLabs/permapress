import type { FC } from 'react'
import { NETWORK_PATH } from '@permapress/imprint'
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

const Column: FC<{ heading: string; links: typeof PRODUCT_LINKS }> = ({ heading, links }) => (
  <div>
    <h2 className="text-[13.5px] font-semibold text-ink">{heading}</h2>
    <ul className="mt-4 space-y-2.5">
      {links.map((link) => (
        <li key={link.href}>
          <a
            href={link.href}
            className="text-[13.5px] text-ink-2 no-underline hover:text-ink hover:underline"
          >
            {link.label}
          </a>
        </li>
      ))}
    </ul>
  </div>
)

/** The host footer is chrome: one hairline, no tint (principle 06, 0096). */
const HostFooter: FC = () => (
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

export default HostFooter
