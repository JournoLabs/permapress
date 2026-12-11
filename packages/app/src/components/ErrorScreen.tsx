import '~/components/LoadingScreen.css'
import { type ReactNode, useState } from 'react'
import { buttonVariants } from '~/components/ui/button'
import { startFresh, useStartFresh } from '~/helpers/startFresh'

type ErrorScreenProps = {
  title: string
  /** Shown only under *Technical details*, collapsed. The message never leads. */
  detail?: string
  /** Extra actions beside *Reload*. */
  actions?: ReactNode
  /** Replaces the default explanation under the title. */
  message?: string
  /** False when deleting local data can't help, as in a browser that's too old. */
  offerStartFresh?: boolean
}

/** A failed startup or a render crash: plain words, *Reload*, and *Start fresh* behind a confirm. */
export default function ErrorScreen({ title, detail, actions, message, offerStartFresh = true }: ErrorScreenProps) {
  const [confirming, setConfirming] = useState(false)
  const startFreshState = useStartFresh()
  const incomplete = offerStartFresh && startFreshState.phase === 'incomplete'
  const deleting = startFreshState.phase === 'deleting'
  // What the last Start fresh left behind, ahead of the error that brought the user here.
  const technical = [
    ...(startFreshState.phase === 'incomplete' && offerStartFresh ? startFreshState.failed : []),
    ...(detail ? [detail] : []),
  ].join('\n')

  return (
    <div className="loading-screen" role="alert" aria-live="assertive">
      <div className="loading-screen__atmosphere" aria-hidden />
      <div className="loading-screen__content">
        <p className="loading-screen__wordmark">PermaPress</p>
        <p className="loading-screen__message">{title}</p>
        <p className="loading-screen__detail">
          {incomplete
            ? 'Some of PermaPress’s data in this browser couldn’t be deleted, usually because PermaPress is open in another tab. Close other PermaPress tabs, then start fresh again.'
            : message
            ? message
            : 'Something in this browser stopped PermaPress from loading. Reloading often fixes it.'}
        </p>

        {confirming || deleting ? (
          <div className="loading-screen__confirm">
            <p className="loading-screen__detail">
              Start fresh deletes PermaPress’s data in this browser and loads it again. Posts you
              published come back from their records when you sign in. Drafts and changes you
              haven’t published are deleted.
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => void startFresh().finally(() => setConfirming(false))}
                disabled={deleting}
                className={buttonVariants({ variant: 'destructive' })}
              >
                {deleting ? 'Deleting…' : 'Delete and start fresh'}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={deleting}
                className={buttonVariants({ variant: 'outline' })}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className={buttonVariants()}
            >
              Reload
            </button>
            {actions}
            {offerStartFresh && (
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className={buttonVariants({ variant: 'outline' })}
              >
                Start fresh
              </button>
            )}
          </div>
        )}

        {technical && (
          <details className="loading-screen__technical">
            <summary>Technical details</summary>
            <p className="whitespace-pre-line">{technical}</p>
          </details>
        )}
      </div>
    </div>
  )
}
