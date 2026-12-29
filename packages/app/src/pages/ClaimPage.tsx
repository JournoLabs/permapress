import { useEffect, useId, useRef, useState, type FC, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { useParams } from 'react-router'
import { WAITING_FOR_ANSWER, type RunView } from 'durable-runs'
import { useRuns } from 'durable-runs/react'
import { Mark, Seal } from '~/components/imprint'
import { Button, inkVerbClass } from '~/components/ui/button'
import { signIn, useSigningIn } from '~/wallet'
import { useClaimCost } from '~/claim/claimCost'
import {
  claimDedupeKey,
  claimRunInput,
  claimRunOutput,
  claimRunSteps,
  MISSING_KEY,
  STAND_IN_CLAIM_KIND,
  type ClaimRunInput,
} from '~/claim/claimRun'
import { giveBackByline } from '~/claim/giveBackByline'
import type { KeptByline } from '~/claim/keptByline'
import { useClaimAccount } from '~/claim/useClaimAccount'
import { useClaimIdentities } from '~/claim/useClaimIdentities'
import { useClaimLink, type ClaimedAs } from '~/claim/useClaimLink'
import { createIdentity } from '~/helpers/createIdentity'
import { featureOn, useFeature } from '~/helpers/features'
import { openExternalUrl } from '~/helpers/openExternalUrl'
import { publicHostOrigin } from '~/helpers/publicHost'
import { CLAIM_PAGE_SENTENCE, isRunWorking } from '~/helpers/runKinds'
import { cn } from '~/lib/utils'
import NotFoundPage from '~/pages/NotFoundPage'
import { runs } from '~/services/runs/appRuns'

const verbClass = cn(inkVerbClass, 'border-0 bg-transparent px-1 py-1 text-[13.5px]')
const factClass = 'text-[12.5px] leading-snug text-ink-3'

const Heading: FC<{ children: ReactNode }> = ({ children }) => (
  <h1 className="m-0 text-[26px] font-extrabold leading-[1.15] tracking-[-0.03em] text-ink">{children}</h1>
)
const Lede: FC<{ children: ReactNode }> = ({ children }) => <p className="m-0 mt-2.5 text-[15px] text-ink-2">{children}</p>
const Part: FC<{ title: string; children: ReactNode }> = ({ title, children }) => (
  <section className="mt-[26px]">
    <h2 className="m-0 text-[13px] font-bold text-ink">{title}</h2>
    {children}
  </section>
)
const Answer: FC<{ children: ReactNode }> = ({ children }) => (
  <div className="mt-6 flex flex-wrap items-center gap-3">{children}</div>
)

/** A page on the host, or its words alone where this environment has no host. */
const HostLink: FC<{ path: string; className?: string; children: ReactNode }> = ({ path, className, children }) => {
  if (!publicHostOrigin) return <span className={className}>{children}</span>
  const url = publicHostOrigin + path
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(inkVerbClass, className)}
      onClick={(e) => {
        e.preventDefault()
        void openExternalUrl(url)
      }}
    >
      {children}
    </a>
  )
}

const Byline: FC<{ byline: KeptByline }> = ({ byline }) => (
  <div className="mt-5 flex items-center gap-3">
    <Mark kind="identity" name={byline.name} accent={byline.accent} size={44} />
    <div className="min-w-0">
      <b className="block text-[17px] leading-tight tracking-[-0.015em] text-ink">{byline.name}</b>
      <span className={factClass}>byline kept by {byline.publicationName}</span>
    </div>
  </div>
)

const Posts: FC<{ byline: KeptByline }> = ({ byline }) => (
  <Part title="The posts">
    {byline.posts.length ? (
      <ul className="m-0 mt-2 list-none border-t border-rule p-0">
        {byline.posts.map((post) => (
          <li key={post.uid} className="flex items-baseline gap-3 border-b border-rule py-2 text-sm">
            <HostLink path={post.path} className="min-w-0 font-semibold">
              {post.title}
            </HostLink>
            <span className={cn(factClass, 'ml-auto whitespace-nowrap')}>{post.date}</span>
          </li>
        ))}
      </ul>
    ) : (
      <p className="m-0 mt-1.5 text-sm text-ink-2">None yet.</p>
    )}
  </Part>
)

const WhatItDoes: FC<{ byline: KeptByline }> = ({ byline: { name, publicationName: pub } }) => (
  <Part title="What claiming does">
    <p className="m-0 mt-1.5 text-sm text-ink-2">
      Your identity is shown on these posts, and on {pub}’s next posts by {name}. The posts stay {pub}’s: you can’t edit
      or unpublish them. You can give the byline back later, and so can {pub}.
    </p>
    <p className="m-0 mt-1.5 text-sm text-ink-2">
      It covers every post above. If you didn’t write all of them, talk to {pub} before you agree.
    </p>
  </Part>
)

const Connect: FC = () => {
  const signingIn = useSigningIn()
  return (
    <Button size="verb" disabled={signingIn} onClick={() => void signIn()}>
      Connect
    </Button>
  )
}

const NEW = 'new'

type ChooseProps = { askUid: string; standInUid: string; byline: KeptByline; address: string; onNotNow: () => void }

/** Which identity the byline becomes, and the answer. */
const Choose: FC<ChooseProps> = ({ askUid, standInUid, byline, address, onNotNow }) => {
  const { identities, reading, failed, again } = useClaimIdentities(address)
  const [picked, setPicked] = useState<string | null>(null)
  const [name, setName] = useState(byline.name)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // State is a render late: a second click in the same moment would make a second identity.
  const sent = useRef(false)
  const nameId = useId()

  const choice = identities.find((i) => i.uid === picked) ?? (picked === NEW ? null : identities[0]) ?? null
  const isNew = choice === null
  const cost = useClaimCost(
    { attestations: 1, newIdentity: isNew },
    isNew ? 'publish your identity and record the claim' : 'record the claim',
  )

  const agree = async () => {
    if (sent.current) return
    sent.current = true
    setStarting(true)
    setError(null)
    try {
      const identity = choice
        ? { name: choice.name, seedUid: choice.uid }
        : { name: name.trim(), ...(await createIdentity({ displayName: name.trim() })) }
      const input: ClaimRunInput = {
        askUid,
        standInUid,
        standInName: byline.name,
        publicationName: byline.publicationName,
        identity,
      }
      await runs.start(STAND_IN_CLAIM_KIND, input, {
        dedupeKey: claimDedupeKey(askUid),
        subjects: [askUid, ...('seedLocalId' in identity ? [identity.seedLocalId] : [])],
      })
    } catch (err) {
      console.warn('Claiming didn’t start', err)
      setError('Couldn’t start. Nothing was recorded. Try again.')
      sent.current = false
      setStarting(false)
    }
  }

  const waiting = reading && identities.length === 0
  return (
    <>
      <Heading>Claim {byline.name}</Heading>
      <Lede>Choose the identity {byline.publicationName}’s posts should name.</Lede>
      <Byline byline={byline} />
      <Posts byline={byline} />
      <Part title="Your identity">
        <div className="mt-2 border-t border-rule">
          {identities.map((identity) => (
            <label key={identity.uid} className="flex cursor-pointer items-center gap-3 border-b border-rule py-[11px]">
              <input
                type="radio"
                name="identity"
                className="m-0 accent-ink"
                checked={choice?.uid === identity.uid}
                onChange={() => setPicked(identity.uid)}
              />
              <Mark kind="identity" name={identity.name} seedUid={identity.uid} size={32} />
              <span className="flex min-w-0 items-center gap-1.5 font-bold text-ink">
                <span className="truncate">{identity.name}</span>
                <Seal />
              </span>
            </label>
          ))}
          {failed ? (
            // Offering a new one here could publish a second identity for someone who has one.
            <div className="flex flex-wrap items-center gap-3 border-b border-rule py-[11px]" role="alert">
              <span className={factClass}>Couldn’t read your identities.</span>
              <button type="button" className={verbClass} onClick={again}>
                Try again
              </button>
            </div>
          ) : waiting ? (
            <p className={cn(factClass, 'm-0 border-b border-rule py-[11px]')} role="status">
              Looking for your identities…
            </p>
          ) : (
            <div className="border-b border-rule py-[11px]">
              <label className={cn('flex items-start gap-3', identities.length > 0 && 'cursor-pointer')}>
                {identities.length ? (
                  <input
                    type="radio"
                    name="identity"
                    className="m-0 mt-1 accent-ink"
                    checked={isNew}
                    onChange={() => setPicked(NEW)}
                  />
                ) : null}
                <span>
                  <span className="block font-bold text-ink">Make my identity</span>
                  <span className={factClass}>
                    {identities.length ? '' : 'You don’t have one yet. '}It’s public the moment it’s published.
                  </span>
                </span>
              </label>
              {isNew ? (
                <div className={cn('mt-3', identities.length > 0 && 'pl-[25px]')}>
                  <label htmlFor={nameId} className="mb-1.5 block text-[13px] font-semibold text-ink">
                    Name
                  </label>
                  <input
                    id={nameId}
                    type="text"
                    autoComplete="off"
                    className="w-full rounded-md border border-field bg-paper px-3 py-2 text-[14.5px] text-ink outline-none hover:border-line focus-visible:border-2 focus-visible:border-ink"
                    value={name}
                    onChange={(e) => setName(e.currentTarget.value)}
                  />
                </div>
              ) : null}
            </div>
          )}
        </div>
      </Part>
      <WhatItDoes byline={byline} />
      {error ? (
        <p className="m-0 mt-5 text-sm font-semibold text-ink" role="alert">
          {error}
        </p>
      ) : null}
      <Answer>
        <Button size="verb" disabled={starting || waiting || failed || (isNew && !name.trim())} onClick={() => void agree()}>
          Agree
        </Button>
        <button type="button" className={verbClass} disabled={starting} onClick={onNotNow}>
          Not now
        </button>
      </Answer>
      {cost ? <p className={cn(factClass, 'm-0 mt-2.5')}>{cost}</p> : null}
    </>
  )
}

const Running: FC<{ run: RunView }> = ({ run }) => {
  const input = claimRunInput(run)
  const steps = claimRunSteps(input)
  // Between two steps none is current: the first that isn't done is next.
  const done = new Set((run.steps ?? []).flatMap((s) => (s.status === 'completed' ? [s.key] : [])))
  const current = steps.find(({ key }) => !done.has(key)) ?? steps.at(-1)!
  return (
    <>
      <Heading>Claiming {input.standInName}</Heading>
      <Lede>{CLAIM_PAGE_SENTENCE}</Lede>
      <ol className="m-0 mt-[22px] list-none border-t border-rule p-0" role="status">
        {steps.map(({ key, label }) => {
          const now = key === current.key
          const isDone = done.has(key) && !now
          return (
            <li
              key={key}
              aria-current={now ? 'step' : undefined}
              className={cn('flex items-center gap-3 border-b border-rule py-3 text-ink-3', now && 'font-bold text-ink')}
            >
              {now ? (
                <span
                  className="size-[13px] shrink-0 animate-spin rounded-full border-2 border-line border-t-ink motion-reduce:animate-none"
                  aria-hidden
                />
              ) : isDone ? (
                <Check className="size-[13px] shrink-0 text-ink" strokeWidth={3} aria-hidden />
              ) : (
                <span className="size-[13px] shrink-0 rounded-full border border-line" aria-hidden />
              )}
              {label}
              {isDone ? <span className={cn(factClass, 'ml-auto')}>Done</span> : null}
            </li>
          )
        })}
      </ol>
    </>
  )
}

/** The step an ended run stopped at. Its view has no steps, which run in order. */
const stoppedAt = (run: RunView) => run.failedStep ?? run.currentStep?.key

/** The new identity a run published before it ended. */
function publishedBy(run: RunView | undefined): string | null {
  if (!run) return null
  const { identity } = claimRunInput(run)
  const at = stoppedAt(run)
  const published = run.status === 'completed' || (at !== undefined && at !== 'identity')
  return 'seedLocalId' in identity && published ? identity.name : null
}

const Failed: FC<{ run: RunView }> = ({ run }) => {
  const [trying, setTrying] = useState(false)
  const { identity } = claimRunInput(run)
  const made = publishedBy(run)
  const publishing = stoppedAt(run) === 'identity'
  const recorded = stoppedAt(run) === 'confirm'
  const reason = run.error?.message
  return (
    <>
      <Heading>
        {recorded
          ? 'The claim hasn’t shown up yet.'
          : publishing
            ? `Couldn’t publish ${identity.name}.`
            : 'Couldn’t record the claim.'}
      </Heading>
      {recorded ? (
        <Lede>It’s recorded, and the network that lists it hasn’t caught up. Trying again only looks for it.</Lede>
      ) : (
        <>
          {reason ? <Lede>{reason}</Lede> : null}
          <Lede>
            {made ? `Your identity ${made} is published and won’t be published again. ` : ''}The byline hasn’t changed.
          </Lede>
        </>
      )}
      <Answer>
        <Button
          size="verb"
          disabled={trying}
          onClick={() => {
            setTrying(true)
            void runs
              .retry(run.id)
              .catch((err) => console.warn('Trying the claim again failed', err))
              .finally(() => setTrying(false))
          }}
        >
          Try again
        </Button>
      </Answer>
    </>
  )
}

type ClaimedProps = {
  claimUid: string
  /** The host prints this claim. */
  live: boolean
  /** Null when the publication that kept it is unpublished. */
  byline: KeptByline | null
  claimedAs: ClaimedAs | null
  refresh: () => Promise<void>
}

const Claimed: FC<ClaimedProps> = ({ claimUid, live, byline, claimedAs, refresh }) => {
  // Inside the Undo window, and until the page is read again.
  const [giving, setGiving] = useState(false)
  return (
    <>
      <Heading>You claimed this byline</Heading>
      <Lede>
        {!byline
          ? 'The publication that kept it isn’t published any more, so its posts don’t show your identity.'
          : live
            ? `${byline.publicationName}’s posts by ${byline.name} now name your identity${claimedAs ? `, ${claimedAs.name}` : ''}, and its next ones will too. A page someone opened before may show the old byline once more; reload it.`
            : `${byline.publicationName}’s posts by ${byline.name} don’t show your identity. It isn’t published any more, or someone has claimed the byline since.`}
      </Lede>
      {byline ? <Posts byline={byline} /> : null}
      <Answer>
        {claimedAs && publicHostOrigin ? (
          <HostLink path={claimedAs.path} className="text-[13.5px]">
            View my page
          </HostLink>
        ) : null}
        {giving ? null : (
          <button
            type="button"
            className={verbClass}
            onClick={() => {
              setGiving(true)
              giveBackByline({
                claimUid,
                byline: live ? byline : null,
                undone: () => setGiving(false),
                done: async () => {
                  await refresh()
                  setGiving(false)
                },
              })
            }}
          >
            Give back the byline
          </button>
        )}
      </Answer>
      <p className={cn(factClass, 'm-0 mt-3.5')}>Keep the link. It’s where you can give the byline back.</p>
    </>
  )
}

const RECHECK_MS = 2000
/** How long after a failed send its claim may still land. */
const MAY_LAND_MS = 120_000

const Page: FC<{ askUid: string }> = ({ askUid }) => {
  const account = useClaimAccount()
  const { answer, refresh, recheck } = useClaimLink(askUid)
  const [notNow, setNotNow] = useState(false)
  const run = useRuns(runs, { kind: STAND_IN_CLAIM_KIND, subject: askUid })[0]

  // What the link can do changes as its run ends.
  const ended = run && !isRunWorking(run.status) ? `${run.id}:${run.status}:${run.updatedAt}` : null
  useEffect(() => {
    if (ended) void refresh()
  }, [ended, refresh])

  const output = run?.status === 'completed' ? claimRunOutput(run) : undefined
  const read = answer === 'failed' ? null : answer
  // The run saw its claim listed, and this read came from a server that hasn't it yet.
  const behind = output?.outcome === 'claimed' && (read?.link.kind === 'open' || read?.link.kind === 'noKey')
  useEffect(() => {
    if (!behind) return
    const timer = setInterval(() => void recheck(), RECHECK_MS)
    return () => clearInterval(timer)
  }, [behind, recheck])

  // A claim whose send failed, or that hadn't shown, can still land: the page says so when it does.
  const mayLand = run && ended && ['claim', 'confirm'].includes(stoppedAt(run) ?? '') ? ended : null
  useEffect(() => {
    if (!mayLand) return
    const timer = setInterval(() => void recheck(), RECHECK_MS)
    const stop = setTimeout(() => clearInterval(timer), MAY_LAND_MS)
    return () => {
      clearInterval(timer)
      clearTimeout(stop)
    }
  }, [mayLand, recheck])

  const working =
    run?.status === 'pending' ||
    run?.status === 'running' ||
    // For the account or the local data, which are on their way.
    (run?.status === 'waiting' && run.waitingFor !== WAITING_FOR_ANSWER)
  if (run && (working || behind)) return <Running run={run} />

  if (answer === 'failed') {
    return (
      <>
        <Heading>Couldn’t read this ask.</Heading>
        <Lede>The network that holds it didn’t answer. Your link is fine.</Lede>
        <Answer>
          <Button size="verb" onClick={() => void refresh()}>
            Try again
          </Button>
        </Answer>
      </>
    )
  }
  if (account.status === 'failed') {
    return (
      <>
        <Heading>Couldn’t read your account.</Heading>
        <Lede>You’re signed in, and your account didn’t answer. Your link is fine.</Lede>
        <Answer>
          <Button size="verb" onClick={account.again}>
            Try again
          </Button>
        </Answer>
      </>
    )
  }
  if (!read || account.status === 'reading') {
    return (
      <p className="m-0 text-sm text-ink-3" role="status">
        Reading the ask…
      </p>
    )
  }

  const { link, byline, claimedAs } = read
  const address = account.status === 'ready' ? account.address : null
  const isMine = 'attester' in link && link.attester.toLowerCase() === address?.toLowerCase()
  const pub = byline?.publicationName ?? 'The publication'
  const askThem = byline ? `ask ${pub} for a new link` : 'ask the publication for a new link'
  const made = publishedBy(run)
  const stillYours = made ? ` Your identity ${made} is published and is yours.` : ''

  if (link.kind === 'cancelled' || (link.kind === 'ended' && address && !isMine)) {
    return (
      <>
        <Heading>{pub} cancelled this ask.</Heading>
        <Lede>
          {byline ? `Its posts by ${byline.name} still say “byline kept by ${pub}”. ` : ''}If you want the byline, {askThem}.
          {stillYours}
        </Lede>
      </>
    )
  }
  if (isMine && (link.kind === 'ended' || link.kind === 'givenBack')) {
    return (
      <>
        <Heading>{link.kind === 'ended' ? `${pub} ended this claim.` : 'You gave this byline back.'}</Heading>
        <Lede>
          {byline ? `${pub}’s posts by ${byline.name} say “byline kept by ${pub}” again. ` : ''}Your identity is still
          yours. To claim the byline again, {askThem}.
        </Lede>
      </>
    )
  }
  if (isMine && 'claimUid' in link) {
    return <Claimed claimUid={link.claimUid} live={link.kind === 'claimed'} byline={byline} claimedAs={claimedAs} refresh={refresh} />
  }
  const used = link.kind === 'used' || 'attester' in link
  // The run may have stopped before it could tell.
  if (output?.outcome === 'usedBySomeoneElse' || (run && !output && used)) {
    const names = byline ? `${pub}’s posts by ${byline.name} name them, not you.` : ''
    return (
      <>
        <Heading>Someone else used this link first.</Heading>
        <Lede>
          {names}
          {stillYours} Tell {byline ? pub : 'the publication'}: they can end that claim and send you a new link.
        </Lede>
      </>
    )
  }
  if (used) {
    return (
      <>
        <Heading>This link was already used.</Heading>
        <Lede>
          {address
            ? `Another wallet used it. If that wasn’t you, ${askThem}.`
            : `If you used it, connect to see your claim. If you didn’t, ${askThem}.`}
        </Lede>
        {address ? null : (
          <Answer>
            <Connect />
          </Answer>
        )}
      </>
    )
  }
  if (link.kind === 'noKey') {
    return (
      <>
        <Heading>{MISSING_KEY.split('. ')[0]}.</Heading>
        <Lede>Some apps cut a link short. Ask for it again, or copy the whole link into your browser.{stillYours}</Lede>
      </>
    )
  }
  if (link.kind === 'notFound' || !byline) {
    return (
      <>
        <Heading>There’s no ask here.</Heading>
        <Lede>Check the link, or ask whoever sent it for a new one.</Lede>
      </>
    )
  }
  // The link still works, so the run stopped before its claim was recorded, or is waiting.
  if (run && run.status !== 'completed') return <Failed run={run} />

  if (!address) {
    return (
      <>
        <Heading>{pub} asks you to claim a byline</Heading>
        <Lede>
          {pub} publishes posts under your name on PermaPress, where each post is a public record anyone can check. If
          you’re this {byline.name}, you can put your own identity on them.
        </Lede>
        <Byline byline={byline} />
        <Posts byline={byline} />
        <WhatItDoes byline={byline} />
        <Answer>
          <Connect />
        </Answer>
        <p className={cn(factClass, 'm-0 mt-2.5')}>One wallet can use this link, once.</p>
      </>
    )
  }
  if (notNow) {
    return (
      <>
        <Heading>Nothing was recorded.</Heading>
        <Lede>The link still works if you change your mind.</Lede>
        <Answer>
          <Button variant="outline" onClick={() => setNotNow(false)}>
            Back to the ask
          </Button>
        </Answer>
      </>
    )
  }
  return (
    <Choose askUid={askUid} standInUid={link.standInUid} byline={byline} address={address} onNotNow={() => setNotNow(true)} />
  )
}

/**
 * What a claim link opens (0247, 0348), with or without an account or an invite. `stand-ins` is read
 * by its flag alone: what it needs of the API is for keeping bylines, and a link must open without it.
 */
const ClaimPage: FC = () => {
  const askUid = useParams().askUid?.toLowerCase() ?? ''
  return useFeature('stand-in-claims') && featureOn('stand-ins') ? <Page key={askUid} askUid={askUid} /> : <NotFoundPage />
}

export default ClaimPage
