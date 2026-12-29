import type { ReactElement } from 'react'
import { Route } from 'react-router'
import BetaAccessLayout from '~/components/Beta/BetaAccessLayout'
import ClaimShell from '~/components/Shell/ClaimShell'
import SeedGateLayout from '~/components/Shell/SeedGateLayout'
import { isBetaGateEnabled } from '~/helpers/betaAccess'
import ClaimPage from '~/pages/ClaimPage'
import RouteErrorPage from '~/pages/RouteErrorPage'

/**
 * The app behind the invite, which desktop never asks for, and the claim page beside it: whoever a
 * publication asks to claim a byline has no invite (0348).
 */
export function shellRoutes(app: ReactElement): ReactElement {
  return (
    <>
      <Route element={<SeedGateLayout />} errorElement={<RouteErrorPage />}>
        <Route element={<ClaimShell />}>
          <Route path="/claim/:askUid" element={<ClaimPage />} />
        </Route>
      </Route>
      {isBetaGateEnabled() ? (
        <Route element={<BetaAccessLayout />} errorElement={<RouteErrorPage />}>
          {app}
        </Route>
      ) : (
        app
      )}
    </>
  )
}
