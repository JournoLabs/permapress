import { Suspense } from 'react'
import { Outlet, ScrollRestoration } from 'react-router'
import { Toaster } from 'sonner'
import AppLayout from '~/components/Layout/AppLayout'
import StartModal from '~/components/Start/StartModal'
import SupportRequestModal from '~/components/SupportRequest/SupportRequestModal'
import { useLogRocketIdentify } from '~/hooks/useLogRocketIdentify'
import { useSyncInAppAuthTokenOnConnect } from '~/hooks/useSyncInAppAuthTokenOnConnect'
import { useRunHoldsHost } from '~/hooks/useRunHold'
import { useRunsHost } from '~/services/runs/useRunsHost'
import { useSupportRequestHost } from '~/hooks/useSupportRequestHost'
import { TwinBanner } from '~/twin'
import { cn } from '~/lib/utils'
import { inkVerbClass } from '~/components/ui/button'

/** A toast's Undo or Dismiss: an underlined ink word (0159). */
const toastActionClass = cn(inkVerbClass, 'shrink-0 whitespace-nowrap')

export default function App() {
  useSyncInAppAuthTokenOnConnect()
  useLogRocketIdentify()
  useRunsHost()
  useRunHoldsHost()
  useSupportRequestHost()

  return (
    <AppLayout>
      <Outlet />
      <ScrollRestoration />
      {/* First run (0191): hosted once, above the routes, like the toaster. */}
      <StartModal />
      {/* A support request (0261): above the routes, so its run outlives any page. */}
      <SupportRequestModal />
      {/* One toast at a time, bottom of the content column, ink on paper, no icon or colour (0159). */}
      <Toaster
        position="bottom-center"
        visibleToasts={1}
        className="imprint-toaster"
        toastOptions={{
          unstyled: true,
          classNames: {
            toast:
              'flex w-full items-center gap-4 border border-rule bg-paper px-3.5 py-[11px] text-[13.5px] leading-snug text-ink shadow-[0_8px_24px_rgb(15_20_25/0.06)]',
            content: 'min-w-0 flex-1',
            icon: 'hidden',
            actionButton: toastActionClass,
            cancelButton: toastActionClass,
          },
        }}
      />
      {TwinBanner ? (
        <Suspense fallback={null}>
          <TwinBanner />
        </Suspense>
      ) : null}
    </AppLayout>
  )
}
