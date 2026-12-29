import '~/components/LoadingScreen.css'
import { checkBrowserSupport } from '@seedprotocol/sdk'
import ErrorScreen from '~/components/ErrorScreen'
import { MissingSettingError } from '~/helpers/devSettings'
import { useStartFresh } from '~/helpers/startFresh'

type LoadingScreenProps = {
  /** Startup failed: show the error screen instead of the spinner. */
  error?: Error | null
  /** The client is stopped because *Start fresh* ran, in this tab or another. */
  stoppedByReset?: boolean
}

/** A Seed error's `code` anywhere in the cause chain. */
function hasErrorCode(error: Error, code: string): boolean {
  for (let e: unknown = error; e instanceof Error; e = (e as { cause?: unknown }).cause) {
    if ((e as { code?: unknown }).code === code) return true
  }
  return false
}

/**
 * Seed's `UnsupportedBrowserError`, or a browser missing what that error checks for: a startup
 * that fails before the Seed client mounts never reaches Seed's own check. Missing isolation
 * headers are a hosting fault, reported by `DatabaseNotPersistentError` instead.
 */
function isUnsupportedBrowser(error: Error): boolean {
  if (hasErrorCode(error, 'BROWSER_UNSUPPORTED')) return true
  return checkBrowserSupport().missing.some((feature) => feature !== 'cross-origin-isolation')
}

export default function LoadingScreen({ error, stoppedByReset = false }: LoadingScreenProps) {
  const startFresh = useStartFresh()
  // The reset in this tab stops the client, so the gate shows this screen while it deletes.
  if (startFresh.phase === 'deleting') {
    return <LoadingMessage>Deleting PermaPress’s data in this browser</LoadingMessage>
  }
  if (startFresh.phase === 'incomplete') {
    return <ErrorScreen title="Couldn’t delete all of PermaPress’s data" />
  }
  if (error && isUnsupportedBrowser(error)) {
    return (
      <ErrorScreen
        title="This browser can’t run PermaPress"
        message="PermaPress needs Chrome or Edge 102, Firefox 114 or Safari 26, or a later version. Update this browser or open PermaPress in another one."
        detail={error.message}
        offerStartFresh={false}
      />
    )
  }
  // Start fresh can't help either: it would hit the same lock, or the same missing headers.
  if (error && hasErrorCode(error, 'OPFS_LOCKED')) {
    return (
      <ErrorScreen
        title="PermaPress is open in another tab"
        message="Another PermaPress tab or window is using its data in this browser. Close the other PermaPress tabs, then reload."
        detail={error.message}
        offerStartFresh={false}
      />
    )
  }
  if (error && hasErrorCode(error, 'DB_NOT_PERSISTENT')) {
    return (
      <ErrorScreen
        title="PermaPress can’t store your work in this browser"
        message="This copy of PermaPress was served without the settings it needs to keep data in this browser. The fault is ours, not your browser’s. Try again later."
        detail={error.message}
        offerStartFresh={false}
      />
    )
  }
  // A clone without its `.env`: only a contributor sees this one.
  if (error instanceof MissingSettingError) {
    return (
      <ErrorScreen
        title={`${error.setting} isn’t set`}
        message={`The app can’t start without it. Copy .env.example to .env at the root of the repository, set ${error.setting}, then restart the dev server.`}
        offerStartFresh={false}
      />
    )
  }
  if (error) {
    return <ErrorScreen title="Couldn’t open your workspace" detail={error.message} />
  }
  // Another tab ran Start fresh. This tab's client is closed and its data is gone, so it can't go on.
  if (stoppedByReset && startFresh.phase !== 'restarting') {
    return (
      <ErrorScreen
        title="PermaPress started fresh in another tab"
        message="PermaPress’s data in this browser was deleted from another tab. Reload to open the new workspace."
        offerStartFresh={false}
      />
    )
  }
  return <LoadingMessage>Initializing workspace</LoadingMessage>
}

function LoadingMessage({ children }: { children: string }) {
  return (
    <div className="loading-screen" role="status" aria-live="polite">
      <div className="loading-screen__atmosphere" aria-hidden />
      <div className="loading-screen__content">
        <p className="loading-screen__wordmark">PermaPress</p>
        <p className="loading-screen__message">
          <span className="loading-screen__spinner" aria-hidden />
          {children}
        </p>
      </div>
    </div>
  )
}
