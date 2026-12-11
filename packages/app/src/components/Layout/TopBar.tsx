import { FC, useState } from 'react'
import { MenuIcon } from 'lucide-react'
import { Link } from 'react-router'
import Breadcrumbs from '~/components/Breadcrumbs/Breadcrumbs'
import { Wordmark } from '~/components/imprint'
import { Sheet, SheetContent, SheetTitle } from '~/components/ui/sheet'
import { NavBody } from '~/components/Nav/LeftNav'
import { RunningChip } from '~/components/Running/RunningCard'
import { useRunningCard } from '~/hooks/useRunningCard'
import ImprintConnectButton from '~/components/Wallet/ImprintConnectButton'

const TopBar: FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { card } = useRunningCard()

  return (
    <>
      <div className="sticky top-0 z-50 flex h-14 shrink-0 items-center gap-[14px] border-b border-rule bg-paper py-0 pl-[18px] pr-[14px]">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="-m-2.5 p-2.5 text-ink-2 hover:text-ink lg:hidden"
        >
          <span className="sr-only">Open sidebar</span>
          <MenuIcon aria-hidden="true" className="size-6" />
        </button>

        <Link
          to="/publications"
          className="inline-flex h-full shrink-0 items-center lg:border-r lg:border-rule lg:pr-4"
        >
          <Wordmark />
        </Link>

        {/* w-0: the chip's text must not set the page's minimum width, or a phone scrolls sideways. */}
        <div className="flex w-0 min-w-0 flex-1 items-center gap-[14px] self-stretch">
          <Breadcrumbs />
          <div className="min-w-0 flex-1" aria-hidden="true" />
          <RunningChip card={card} onOpen={() => setMobileOpen(true)} />
          <div className="imprint-connect-slot flex shrink-0 items-center">
            <ImprintConnectButton />
          </div>
        </div>
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[206px] max-w-[206px] p-0 sm:max-w-[206px]" showCloseButton={false}>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <NavBody onNavigate={() => setMobileOpen(false)} showWordmark showWalletFooter />
        </SheetContent>
      </Sheet>
    </>
  )
}

export default TopBar
