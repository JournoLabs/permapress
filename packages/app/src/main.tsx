import '~/helpers/ensureSeedFileSystemInit'
// Sets Imprint's chain profile before anything renders a seal link.
import { getPublishChainConfig, type PublishChainConfig } from '~/helpers/chain'
import React from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import {
  createBrowserRouter,
  createHashRouter,
  createRoutesFromElements,
  Route,
  Navigate,
} from 'react-router'
import '~/index.css'
import '~/fonts.css'
import { initPublish, PublishProvider } from '@seedprotocol/publish'
import LoadingScreen from '~/components/LoadingScreen'
import { WalletHost } from '~/wallet/WalletHost'
import { authorizePublish } from '~/helpers/publishPass'
import { BillingSessionProvider } from '~/billing/BillingSessionContext'
import { BetaAccessProvider } from '~/beta/BetaAccessContext'
import { SeedProvider } from '@seedprotocol/react'
import App from '~/App'
import IdentitiesPage from '~/pages/IdentitiesPage'
import SeedGateLayout from '~/components/Shell/SeedGateLayout'
import { shellRoutes } from '~/components/Shell/shellRoutes'

/** Phase 0 checks for the Portfolio build. Dev builds only; the import is dropped from production. */
const PortfolioSeedChecksPage = import.meta.env.DEV
  ? React.lazy(() => import('~/pages/dev/PortfolioSeedChecksPage'))
  : null
import PostsPage from '~/pages/PostsPage'
import FilesPage from '~/pages/FilesPage'
import PostImportPage from '~/pages/PostImportPage'
import PostEditPage from '~/pages/PostEditPage'
import PostPageLayout from '~/components/Post/PostPageLayout'
import TrashPage from '~/pages/TrashPage'
import PublicationsPage from '~/pages/PublicationsPage'
import PublicationPage from '~/pages/PublicationPage'
import PublicationEditPage from '~/pages/PublicationEditPage'
import PortfoliosPage from '~/pages/PortfoliosPage'
import PortfolioPage from '~/pages/PortfolioPage'
import PortfolioEditPage from '~/pages/PortfolioEditPage'
import PortfolioCopyPage, { PortfolioCopiesIndex } from '~/pages/PortfolioCopyPage'
import IdentityEditPage from './pages/IdentityEditPage'
import IdentityPage from './pages/IdentityPage'
import ActivityPage from '~/pages/ActivityPage'
import ActivityDetailPage from '~/pages/ActivityDetailPage'
import SettingsPage, { SettingsIndexRedirect } from '~/pages/SettingsPage'
import SupportRequestPage from '~/pages/SupportRequestPage'
import AutoPublishPage from '~/pages/AutoPublishPage'
import FeedMapPage from '~/pages/FeedMapPage'
import RepublishPage from '~/pages/RepublishPage'
import NotFoundPage from '~/pages/NotFoundPage'
import RouteErrorPage from '~/pages/RouteErrorPage'
import { redirectLegacyHashRoutes } from '~/helpers/redirectLegacyHashRoutes'
import { startArweaveGateway } from '~/helpers/startArweaveGateway'
import { TooltipProvider } from '~/components/ui/tooltip'
import { isDesktopRuntime } from '~/platform/runtimeEnv'
import { deployManagedAccountForPublish } from '~/wallet/seedAccount'
import { requireDevSettings } from '~/helpers/devSettings'
import { warnOnExecutorConfigMismatch } from '~/helpers/executorConfigCheck'
import { syncInAppWalletAuthToken } from '~/helpers/syncInAppWalletAuthToken'
import { captureSupportToken } from '~/support/supportToken'
import { SupportSessionProvider } from '~/support/SupportSessionContext'
import { captureClaimKey, watchClaimKeys } from '~/claim/claimKeys'
import { initLogRocket } from '~/helpers/logRocket'
import { setStartFreshRestart } from '~/helpers/startFresh'
import { PERMAPRESS_ARWEAVE_UPLOAD_TAGS } from '~/helpers/publishConstants'
import { twinPublishConfig } from '~/twin'
import { withSignInOptions } from '~/wallet/signInOptions'

// Must run before React mounts ConnectButton AutoConnect — copies bare
// walletToken-{clientId} into seedProtocol:inAppPublish: so first-login refresh works.
syncInAppWalletAuthToken()

// Before LogRocket, which records the page's address: a claim link's key leaves it here (0348).
captureClaimKey()
watchClaimKeys()

// Staging-only (VITE_LOGROCKET_APP_ID). No-ops in production / desktop.
void initLogRocket()

async function bootstrap(publishChain: PublishChainConfig): Promise<void> {
  if (import.meta.env.DEV) {
    requireDevSettings({ VITE_THIRDWEB_CLIENT_ID: import.meta.env.VITE_THIRDWEB_CLIENT_ID })
  }

  initPublish({
    ...publishChain,
    ...(await startArweaveGateway()),
    thirdwebClientId: import.meta.env.VITE_THIRDWEB_CLIENT_ID,
    modularAccountModuleContract: import.meta.env.VITE_MODULAR_ACCOUNT_MODULE_CONTRACT,
    useModularExecutor: true,
    /** First publish on a new origin deploys the ManagedAccount on the profile's chain (avoids `managed_not_ready`). */
    autoDeployManagedAccount: true,
    deployManagedAccount: deployManagedAccountForPublish,
    arweaveUploadTags: PERMAPRESS_ARWEAVE_UPLOAD_TAGS,
    authorizePublish,
    ...twinPublishConfig,
    thirdweb: withSignInOptions(publishChain.thirdweb),
  })

  if (import.meta.env.DEV) void warnOnExecutorConfigMismatch()

  renderApp()
  setStartFreshRestart(renderApp)
}

let appRouter: ReturnType<typeof createBrowserRouter> | null = null
let appMount = 0

/**
 * Mounts the providers with a new router. *Start fresh* calls it again once the local data is
 * deleted, so no provider, query cache or route error from the old workspace survives, and the
 * Seed gate runs `init` again.
 */
function renderApp(): void {
  const previous = appRouter
  const createRouter = isDesktopRuntime() ? createHashRouter : createBrowserRouter
  const router = createRouter(createRoutesFromElements(buildShellRoutes()))
  appRouter = router
  appMount += 1

  root.render(
    <React.StrictMode key={appMount}>
      <TooltipProvider>
        <PublishProvider>
          <BetaAccessProvider>
            <BillingSessionProvider>
              <SupportSessionProvider>
                <SeedProvider>
                  <RouterProvider router={router} />
                  <WalletHost />
                </SeedProvider>
              </SupportSessionProvider>
            </BillingSessionProvider>
          </BetaAccessProvider>
        </PublishProvider>
      </TooltipProvider>
    </React.StrictMode>,
  )
  previous?.dispose()
}

function buildAppRoutes(): React.ReactElement {
  return (
    <>
      <Route path="identities">
        <Route index element={<IdentitiesPage />} />
        <Route path=":identityId">
          <Route index element={<IdentityPage />} />
          <Route path="edit" element={<IdentityEditPage />} />
        </Route>
      </Route>
      <Route path="posts">
        <Route index element={<PostsPage />} />
        <Route path="import" element={<PostImportPage />} />
        <Route path=":postId" element={<PostPageLayout />}>
          <Route index element={<Navigate to="edit" replace />} />
          <Route path="edit" element={<PostEditPage />} />
        </Route>
      </Route>
      <Route path="publications">
        <Route index element={<PublicationsPage />} />
        <Route path=":publicationId">
          <Route index element={<PublicationEditPage />} />
          <Route path="edit" element={<PublicationPage />} />
        </Route>
      </Route>
      <Route path="portfolios">
        <Route index element={<PortfoliosPage />} />
        <Route path=":portfolioId">
          <Route index element={<PortfolioEditPage />} />
          <Route path="edit" element={<PortfolioPage />} />
          <Route path="copies" element={<PortfolioCopiesIndex />} />
          <Route path="copies/:clipId" element={<PortfolioCopyPage />} />
        </Route>
      </Route>
      <Route path="files" element={<FilesPage />} />
      <Route path="auto-publish">
        <Route index element={<AutoPublishPage />} />
        <Route path="new" element={<FeedMapPage />} />
        <Route path="draft/:draftId" element={<FeedMapPage />} />
        <Route path="republish/:migrationId" element={<RepublishPage />} />
        <Route path=":pipelineId" element={<FeedMapPage />} />
      </Route>
      <Route path="activity" element={<ActivityPage />} />
      <Route path="activity/:processType/:recordId" element={<ActivityDetailPage />} />
      {/* Redirects the old short form to activity/publish/:recordId. */}
      <Route path="activity/:recordId" element={<ActivityDetailPage />} />
      <Route path="trash" element={<TrashPage />} />
      {PortfolioSeedChecksPage && (
        <Route
          path="dev/portfolio-checks"
          element={
            <React.Suspense fallback={null}>
              <PortfolioSeedChecksPage />
            </React.Suspense>
          }
        />
      )}
      <Route path="settings">
        <Route index element={<SettingsIndexRedirect />} />
        <Route path=":tab" element={<SettingsPage />} />
      </Route>
      <Route path="support-request" element={<SupportRequestPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </>
  )
}

function buildShellRoutes(): React.ReactElement {
  return shellRoutes(
    <Route element={<SeedGateLayout />} errorElement={<RouteErrorPage />}>
      <Route path="/" element={<App />}>
        <Route index element={<Navigate to="/posts" replace />} />
        {buildAppRoutes()}
      </Route>
    </Route>,
  )
}

const root = createRoot(document.getElementById('root') as HTMLElement)

function renderStartupError(err: unknown): void {
  root.render(<LoadingScreen error={err instanceof Error ? err : new Error(String(err))} />)
}

// Before anything async, so a failed bootstrap still leaves the URL clean: the support token
// leaves the URL (0219), and a legacy `/#/posts` bookmark becomes `/posts`.
if (!isDesktopRuntime()) {
  captureSupportToken()
  redirectLegacyHashRoutes()
}

// Resolved outside the bootstrap: a chain the app can't publish on is a config error.
const publishChain = ((): PublishChainConfig | null => {
  try {
    return getPublishChainConfig()
  } catch (err) {
    console.error('[bootstrap] chain profile is not usable', err)
    renderStartupError(err)
    return null
  }
})()

if (publishChain) {
  void bootstrap(publishChain).catch((err) => {
    console.error('[bootstrap] failed to start', err)
    renderStartupError(err)
  })
}
