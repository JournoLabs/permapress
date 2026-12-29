import { useState, type FC, type ReactNode } from 'react'
import { useClaimCost, type ClaimWork } from '~/claim/claimCost'
import { askToClaim, claimForOwnIdentity } from '~/claim/standInClaims'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '~/components/ui/dialog'
import { formatPublishFailureMessage } from '~/helpers/formatPublishFailureMessage'
import { outcomeToast } from '~/helpers/toast'

/** Copies a claim link. The link holds its key, so it is never drawn: a browser that refuses says so. */
export async function copyClaimLink(link: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(link)
  } catch {
    return false
  }
  outcomeToast('Link copied.')
  return true
}

export const COPY_REFUSED = 'Your browser didn’t let PermaPress copy the link. Try again.'

const Body: FC<{ children: ReactNode }> = ({ children }) => (
  <div className="mt-3 flex flex-col gap-2.5 text-[13.5px] leading-snug text-ink-2 [&_p]:m-0">{children}</div>
)

const ErrorLine: FC<{ children: ReactNode }> = ({ children }) => (
  <p className="mt-3 text-[13.5px] font-semibold leading-snug text-ink" role="alert">
    {children}
  </p>
)

type SignProps = {
  title: string
  children: ReactNode
  work: ClaimWork
  /** Finishes the cost line, *About $0.01 to …*. */
  costOf: string
  /** The button while the wallet works. */
  busyLabel: string
  sign: () => Promise<void>
  onClose: () => void
}

/** A confirm whose verb signs. It stays open, saying why, when signing fails. */
const SignForm: FC<SignProps> = ({ title, children, work, costOf, busyLabel, sign, onClose }) => {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cost = useClaimCost(work, costOf)
  const press = async () => {
    setBusy(true)
    setError(null)
    try {
      await sign()
    } catch (err) {
      console.warn(`${costOf} failed`, err)
      setError(formatPublishFailureMessage(err) || 'Couldn’t sign that. Try again.')
      setBusy(false)
    }
  }
  return (
    <DialogContent
      aria-describedby={undefined}
      aria-busy={busy}
      onEscapeKeyDown={(e) => busy && e.preventDefault()}
      onInteractOutside={(e) => busy && e.preventDefault()}
    >
      <DialogTitle>{title}</DialogTitle>
      <Body>{children}</Body>
      {error ? <ErrorLine>{error}</ErrorLine> : null}
      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        {cost ? <span className="mr-auto text-[12.5px] text-ink-3">{cost}</span> : null}
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
          Cancel
        </Button>
        <Button type="button" size="verb" disabled={busy} onClick={() => void press()}>
          {busy ? busyLabel : 'Sign'}
        </Button>
      </div>
    </DialogContent>
  )
}

type Props = {
  standInUid: string
  /** The stand-in's name. */
  name: string
  /** The stand-in changed, or may have: read its claim again. */
  onChanged: () => Promise<void>
  onClose: () => void
}

/**
 * The owner asks someone to claim the byline kept for them (0247, 0348): **Sign** records the Ask,
 * then **Copy link** is its own press, because a browser may refuse a copy that long after a click.
 */
export const AskToClaimDialog: FC<Props & { askUids: readonly string[] }> = ({
  standInUid,
  name,
  askUids,
  onChanged,
  onClose,
}) => {
  const [link, setLink] = useState<string | null>(null)
  const [refused, setRefused] = useState(false)
  // As it was when the dialog opened: signing replaces them.
  const [stopping] = useState(askUids.length)

  if (link === null) {
    return (
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <SignForm
          title={`Ask ${name} to claim this byline…`}
          work={{ attestations: 1, revocations: stopping }}
          costOf="record the ask"
          busyLabel="Recording the ask…"
          onClose={onClose}
          sign={async () => {
            try {
              setLink((await askToClaim(standInUid)).link)
            } finally {
              // An ask that timed out may still have landed, with a key nobody has.
              await onChanged()
            }
          }}
        >
          <p>
            Your wallet records the ask now. When {name} agrees, their identity is shown on your posts by {name} and
            on your next ones. No post changes.
          </p>
          <p>
            Send the link however you reach {name}. One wallet can use it, once. If the wrong person claims it, you
            can end the claim.
          </p>
          {stopping ? <p className="font-semibold text-ink">The link you sent before stops working.</p> : null}
        </SignForm>
      </Dialog>
    )
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>Send {name} the link</DialogTitle>
        <Body>
          <p>The ask is recorded. Send the link however you reach {name}. One wallet can use it, once.</p>
        </Body>
        {refused ? <ErrorLine>{COPY_REFUSED}</ErrorLine> : null}
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            type="button"
            size="verb"
            onClick={async () => {
              if (await copyClaimLink(link)) onClose()
              else setRefused(true)
            }}
          >
            Copy link
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** *That’s {identity}*: the owner says a kept byline is one of their own identities. */
export const OwnIdentityDialog: FC<
  Props & { identity: { uid: string; name: string }; askUids: readonly string[] }
> = ({ standInUid, name, identity, askUids, onChanged, onClose }) => (
  <Dialog open onOpenChange={(open) => !open && onClose()}>
    <SignForm
      title={`${name} is ${identity.name}…`}
      work={{ attestations: 1, revocations: askUids.length }}
      costOf="record the claim"
      busyLabel="Recording the claim…"
      onClose={onClose}
      sign={async () => {
        try {
          await claimForOwnIdentity(standInUid, identity.uid)
        } finally {
          await onChanged()
        }
        onClose()
      }}
    >
      <p>
        Your wallet records the claim now. {identity.name} is shown on your posts by {name} and on your next ones. No
        post changes. You can end the claim later.
      </p>
    </SignForm>
  </Dialog>
)
