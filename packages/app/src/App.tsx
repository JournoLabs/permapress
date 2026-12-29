import { Suspense } from 'react'
import { Outlet, ScrollRestoration } from 'react-router'
import AppLayout from '~/components/Layout/AppLayout'
import AppToaster from '~/components/Shell/AppToaster'
import StartModal from '~/components/Start/StartModal'
import SupportRequestModal from '~/components/SupportRequest/SupportRequestModal'
import { useShellHost } from '~/hooks/useShellHost'
import { useSupportRequestHost } from '~/hooks/useSupportRequestHost'
import { TwinBanner } from '~/twin'

export default function App() {
  useShellHost()
  useSupportRequestHost()

  return (
    <AppLayout>
      <Outlet />
      <ScrollRestoration />
      {/* First run (0191): hosted once, above the routes, like the toaster. */}
      <StartModal />
      {/* A support request (0261): above the routes, so its run outlives any page. */}
      <SupportRequestModal />
      <AppToaster />
      {TwinBanner ? (
        <Suspense fallback={null}>
          <TwinBanner />
        </Suspense>
      ) : null}
    </AppLayout>
  )
}
