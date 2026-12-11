import type { FC } from 'react'
import { FileIcon, History, RssIcon, SettingsIcon, TrashIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { useActiveAccount } from 'thirdweb/react'
import { cn } from '~/lib/utils'
import { Wordmark } from '~/components/imprint'
import { LeftNavItems, type LeftNavItem } from '~/helpers/constants'
import ArweaveStatusNavItem from '~/components/Nav/ArweaveStatusNavItem'
import GettingStartedBlock from '~/components/Nav/GettingStartedBlock'
import SupportRequestBlock from '~/components/Nav/SupportRequestBlock'
import RunningCard from '~/components/Running/RunningCard'
import { useRunningCard } from '~/hooks/useRunningCard'
import { usePremiumEntitlement } from '~/hooks/usePremiumEntitlement'
import { shortenHex } from '@permapress/imprint'

type NavBodyProps = {
  onNavigate?: () => void
  className?: string
  /** Wordmark for the mobile sheet; desktop chrome keeps it in the TopBar. */
  showWordmark?: boolean
  /** Truncated address in the sheet footer when connected (study 06 §07). */
  showWalletFooter?: boolean
}

/** The utility zone under the workspace objects. */
const UTILITY_NAV_ITEMS: LeftNavItem[] = [
  { name: 'Files', href: 'files', icon: FileIcon },
  { name: 'Runs', href: 'activity', icon: History },
  { name: 'Trash', href: 'trash', icon: TrashIcon },
  { name: 'Settings', href: 'settings', icon: SettingsIcon },
]

const navLinkClass = (active: boolean) =>
  cn(
    'imprint-chrome group flex items-center gap-x-3 rounded-md px-2 py-2 transition-colors',
    active
      ? 'bg-press-soft font-bold text-ink'
      : 'font-normal text-ink-2 hover:bg-wash hover:text-ink',
  )

export const NavBody: FC<NavBodyProps> = ({
  onNavigate,
  className,
  showWordmark = false,
  showWalletFooter = false,
}) => {
  const { pathname } = useLocation()
  const { card } = useRunningCard()
  const account = useActiveAccount()
  const { billingEnabled, isPremium, loading: billingLoading } = usePremiumEntitlement()
  const showAutoPublish = billingEnabled && !billingLoading && isPremium

  const isItemActive = (href: string) =>
    pathname === `/${href}` || pathname.startsWith(`/${href}/`)

  const navLink = (item: LeftNavItem) => {
    const active = isItemActive(item.href)
    return (
      <Link key={item.name} to={`/${item.href}`} className={navLinkClass(active)} onClick={onNavigate}>
        <item.icon
          aria-hidden="true"
          className={cn('size-[15px] shrink-0', active && 'text-press')}
        />
        {item.name}
      </Link>
    )
  }

  const renderItem = (item: LeftNavItem) => <li key={item.name}>{navLink(item)}</li>

  return (
    <div className={cn('flex h-full grow flex-col bg-paper', className)}>
      {showWordmark && (
        <div className="flex h-14 shrink-0 items-center px-5">
          <Link
            to="/publications"
            onClick={onNavigate}
            className="inline-flex"
          >
            <Wordmark />
          </Link>
        </div>
      )}
      <nav className={cn('flex flex-1 flex-col px-3 pb-4', !showWordmark && 'pt-[22px]')}>
        <ul role="list" className="flex flex-1 flex-col gap-y-6">
          <li>
            <ul role="list" className="space-y-0.5">
              {LeftNavItems.map(renderItem)}
              {showAutoPublish &&
                renderItem({ name: 'Auto-publish', href: 'auto-publish', icon: RssIcon })}
            </ul>
          </li>

          <li className="mt-auto">
            <RunningCard card={card} onNavigate={onNavigate} />
            <SupportRequestBlock onNavigate={onNavigate} />
            <GettingStartedBlock onNavigate={onNavigate} />
          </li>

          <li className="-mt-6 space-y-0.5 border-t border-rule pt-3">
            {UTILITY_NAV_ITEMS.map(navLink)}
            <ArweaveStatusNavItem />
            {showWalletFooter && account?.address && (
              <p
                className="px-2 pt-2 font-mono text-xs tracking-tight text-ink-3"
                title={account.address}
              >
                {shortenHex(account.address)}
              </p>
            )}
          </li>
        </ul>
      </nav>
    </div>
  )
}

const LeftNav: FC = () => {
  return (
    <div
      id="left-nav"
      className="hidden lg:fixed lg:bottom-0 lg:top-14 lg:z-40 lg:flex lg:w-60 lg:flex-col lg:border-r lg:border-rule"
    >
      <NavBody />
    </div>
  )
}

export default LeftNav
