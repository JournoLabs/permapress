import type { FC } from 'react'
import { Outlet } from 'react-router'
import { Wordmark } from '~/components/imprint'
import AppToaster from '~/components/Shell/AppToaster'
import { WalletButton } from '~/wallet/WalletButton'
import { useShellHost } from '~/hooks/useShellHost'

/**
 * The claim page's frame (0348): who is signed in, and nothing that leads into the app, which its
 * reader may have no invite for.
 */
const ClaimShell: FC = () => {
  useShellHost()
  return (
    <div className="w-full min-w-0">
      <header className="sticky top-0 z-50 flex h-14 items-center justify-between gap-3.5 border-b border-rule bg-paper pl-[18px] pr-[14px]">
        <Wordmark />
        <div className="imprint-connect-slot flex shrink-0 items-center">
          <WalletButton />
        </div>
      </header>
      <main className="mx-auto max-w-[35rem] px-5 pb-24 pt-9">
        <Outlet />
      </main>
      <AppToaster />
    </div>
  )
}

export default ClaimShell
