import { useCallback, useEffect, useState, type FC, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useCreateItem } from '@seedprotocol/react'
import { signIn, useWalletStatus } from '~/wallet'
import { X } from 'lucide-react'
import HowCards from '~/components/Start/HowCards'
import { startStore, type StartPath } from '~/helpers/gettingStarted'
import { featureOn } from '~/helpers/features'
import { requestEasSync, useEasSyncInProgress } from '~/helpers/easSync'
import { postEditPath } from '~/helpers/publishRecordRoutes'
import { useCreateAndOpen } from '~/hooks/useCreateAndOpen'
import { useGettingStarted, type StepKey } from '~/hooks/useGettingStarted'
import { cn } from '~/lib/utils'
import { buttonVariants, inkVerbClass } from '~/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogTitle } from '~/components/ui/dialog'
import SectionLabel from '~/components/imprint/SectionLabel'
import '~/components/Start/Start.css'
import { shortenHex } from '@permapress/imprint'
import { settingsPath } from '~/pages/settingsTabs'


const pressClass = buttonVariants({ size: 'verb' })
const quietPillClass = buttonVariants({ variant: 'outline', size: 'chip' })
const factLinkClass =
  'text-ink-2 underline decoration-line underline-offset-[3px] hover:text-ink hover:decoration-ink'

const PATHS: { value: StartPath; title: string; detail: string }[] = [
  {
    value: 'feed',
    title: 'A newsletter or blog with a feed',
    detail: 'Substack, Ghost, WordPress, Medium. PermaPress republishes each new item. Premium.',
  },
  { value: 'url', title: 'A post at a web address', detail: 'Bring it in as a draft, then publish it here.' },
  { value: 'write', title: 'Nowhere yet', detail: 'Write here, or paste from wherever you draft.' },
]

const StartLabel: FC<{ children: ReactNode }> = ({ children }) => (
  <SectionLabel tone="caps" className="mb-1 mt-[26px]">
    {children}
  </SectionLabel>
)

type Step = {
  title: string
  detail: string
  action?: { label: string; run: () => void }
  /** Where the step happens, when it can't be taken from here yet (0192). */
  wait?: string
  done?: ReactNode
  /** Why its action didn't work. */
  error?: string | null
}

/**
 * First run (0191). Opens by itself once, on Posts, before the author has published. The sidebar's
 * Getting started block reopens it. Choosing a step closes it and goes there.
 */
const StartModal: FC = () => {
  const g = useGettingStarted()
  const { store } = g
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { createItem } = useCreateItem()
  const {
    start: newPost,
    isCreating,
    error: newPostError,
  } = useCreateAndOpen(
    () => createItem('Post'),
    postEditPath,
    'Couldn’t create a post. Try again.',
    startStore.close,
  )
  const restoring = useWalletStatus() === 'restoring'
  const syncing = useEasSyncInProgress()
  const [changing, setChanging] = useState(false)

  // Opens by itself once, on the first visit, before anything this author published has arrived.
  // Waits for auto-connect and the EAS pull, so a returning author on a new device is not welcomed
  // (0192). A first visit that starts on another route goes to Posts first, so Start opens over the
  // list its steps lead to (0196).
  // Signed out, there is nothing to pull, so the sync isn't waited on. Signed in, Start asks for the
  // pull itself rather than relying on the route to: only Posts pulls on view.
  const settled = g.loaded && !restoring && (!g.connected || !syncing)
  const needsDecision = g.shown && !store.autoOpened && !g.hasPublished
  useEffect(() => {
    if (needsDecision && g.connected) void requestEasSync({ minIntervalMs: 30_000 })
  }, [needsDecision, g.connected])
  useEffect(() => {
    if (!settled || !g.shown || store.autoOpened || g.hasPublished) return
    if (pathname !== '/posts') navigate('/posts', { replace: true })
    startStore.markAutoOpened()
    startStore.open()
  }, [settled, g.shown, store.autoOpened, g.hasPublished, pathname, navigate])

  const go = useCallback(
    (to: string) => {
      startStore.close()
      navigate(to)
    },
    [navigate],
  )

  // Sign-in started here comes back here, so the step can be seen turning into a fact.
  const startSignIn = useCallback(async () => {
    startStore.close()
    await signIn()
    startStore.open()
  }, [])

  const postLink = (p: { seedLocalId: string; title: string }) => (
    <Link to={postEditPath(p.seedLocalId)} onClick={() => startStore.close()} className={factLinkClass}>
      {p.title}
    </Link>
  )

  const step = (key: StepKey): Step => {
    switch (key) {
      case 'post':
        return g.path === 'url'
          ? {
              title: 'Bring a post in',
              detail: 'Paste the address of something you’ve published elsewhere. It becomes a draft here.',
              action: { label: 'Bring one in', run: () => go('/posts/import') },
              done: g.draft ? <>Draft · {postLink(g.draft)}</> : g.publishedPost ? <>Post · {postLink(g.publishedPost)}</> : null,
            }
          : {
              title: 'Write a post',
              detail: 'Start a draft on this device. Write here, or paste from wherever you draft.',
              action: { label: isCreating ? 'Creating…' : 'New post', run: newPost },
              error: newPostError,
              done: g.draft ? <>Draft · {postLink(g.draft)}</> : g.publishedPost ? <>Post · {postLink(g.publishedPost)}</> : null,
            }
      case 'signin':
        return {
          title: 'Sign in',
          detail: featureOn('sign-in-options')
            ? 'Your account is what signs what you publish. Email or a passkey. It’s a Seed account, so a code sent by email comes from Seed Protocol.'
            : 'Your account is what signs what you publish. Email, a passkey or Farcaster. No wallet app needed. It’s a Seed account, so a code sent by email comes from Seed Protocol.',
          action: { label: 'Sign in', run: () => void startSignIn() },
          done: g.address ? (
            <>
              Signed in · <span className="font-mono text-[12px]">{shortenHex(g.address)}</span>
            </>
          ) : null,
        }
      case 'publish':
        return {
          title: 'Publish it',
          detail: 'Read it over, then press Publish. The price shows beside the button first.',
          action: g.draft ? { label: 'Open draft', run: () => go(postEditPath(g.draft!.seedLocalId)) } : undefined,
          wait: 'In the editor',
          done: g.publishedPost ? <>Published · {postLink(g.publishedPost)}</> : null,
        }
      case 'premium':
        return {
          title: 'Auto-publish is Premium',
          detail: 'PermaPress checks your feed and publishes each new item, signed, as it appears.',
          action: { label: 'See plans', run: () => go(settingsPath('premium')) },
          done: 'Premium',
        }
      case 'map':
        return {
          title: 'Map your feed',
          detail: 'Load a sample item, choose which items to publish, and map its fields. Nothing is published until you turn it on.',
          action: g.isPremium ? { label: 'Map a feed', run: () => go('/auto-publish/new') } : undefined,
          wait: 'After Premium',
        }
    }
  }

  let pressed = false
  const rows = g.steps.map((key, i) => {
    const s = step(key)
    const done = g.isDone(key)
    let right: ReactNode
    if (done) right = <span className="whitespace-nowrap text-[12.5px] text-ink-3">{s.done}</span>
    else if (!s.action) right = <span className="whitespace-nowrap text-[12.5px] text-ink-3">{s.wait}</span>
    else {
      // The next step the author can take is the modal's one --press fill (0192).
      const isNext = !pressed
      pressed = true
      right = (
        <button type="button" onClick={s.action.run} disabled={isCreating} className={isNext ? pressClass : quietPillClass}>
          {s.action.label}
        </button>
      )
    }
    return (
      <li
        key={key}
        className="grid grid-cols-[22px_1fr] items-center gap-x-2.5 border-b border-rule py-[13px] sm:grid-cols-[22px_1fr_auto]"
      >
        <span className="self-start pt-0.5 text-[12.5px] tabular-nums text-ink-3">{i + 1}</span>
        <div>
          <div className={cn('text-[14.5px] tracking-tight', done ? 'font-semibold text-ink-2' : 'font-bold text-ink')}>
            {s.title}
          </div>
          {!done ? <div className="max-w-[56ch] text-[13px] text-ink-2">{s.detail}</div> : null}
          {!done && s.error ? (
            <p className="mt-1.5 text-[12.5px] text-danger" role="alert">
              {s.error}
            </p>
          ) : null}
        </div>
        <div className="col-start-2 mt-2 sm:col-start-auto sm:mt-0 sm:justify-self-end sm:text-right">{right}</div>
      </li>
    )
  })

  const later = [
    {
      title: 'Name yourself',
      detail: 'An identity is the byline readers see and can follow. Posts can go out without one.',
      label: 'Create identity',
      to: '/identities',
    },
    {
      title: 'Start a publication',
      detail: 'A masthead and its own address. Without one, posts live at permapress.xyz/posts/….',
      label: 'Create publication',
      to: '/publications',
    },
    ...(g.feedOffered && g.path !== 'feed'
      ? [
          {
            title: 'Map your feed',
            detail: 'If you also publish somewhere with a feed, PermaPress can republish each new item. Premium.',
            label: 'Map a feed',
            to: g.isPremium ? '/auto-publish/new' : settingsPath('premium'),
          },
        ]
      : []),
  ]

  const live = g.hasPublished
  const showCards = !live && !store.howDone
  const paths = PATHS.filter((p) => p.value !== 'feed' || g.feedOffered)
  const chosen = paths.find((p) => p.value === g.path)

  return (
    <Dialog open={store.modalOpen && g.shown} onOpenChange={(open) => !open && startStore.close()}>
      <DialogContent
        box="bare"
        className="max-h-[calc(100vh-2rem)] w-[min(680px,calc(100vw-2rem))] overflow-y-auto rounded-2xl bg-paper px-[18px] pb-[18px] pt-[22px] shadow-[0_20px_60px_rgb(15_20_25/0.25)] outline-none sm:px-8 sm:pb-[22px] sm:pt-7"
        aria-describedby="start-lede"
      >
        <DialogClose
          className="absolute right-4 top-3.5 cursor-pointer px-2 py-1 text-ink-3 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          aria-label="Close"
        >
          <X className="size-5" aria-hidden />
        </DialogClose>

        <DialogTitle className="m-0 pr-8 text-[24px] font-extrabold leading-[1.15] tracking-[-0.03em] text-ink">
          {live ? 'Your first page is live' : 'Welcome to PermaPress'}
        </DialogTitle>
        <p id="start-lede" className="mt-2.5 max-w-[52ch] text-[15.5px] leading-[1.55] text-ink-2">
          {live
            ? 'Everything below is optional.'
            : showCards
              ? 'Three things work differently here. One at a time, then a few steps to a live page.'
              : 'Three things work differently here. After that, a few steps to a live page.'}
        </p>

        {!live ? (
          <>
            <StartLabel>How publishing works here</StartLabel>
            {showCards ? (
              <HowCards onDone={() => startStore.setHowDone(true)} />
            ) : (
              <div className="flex flex-wrap items-baseline gap-3 border-b border-rule py-3 text-[14px] text-ink-2">
                <span>Local drafts, permanent versions, signed records.</span>
                <button type="button" className={inkVerbClass} onClick={() => startStore.setHowDone(false)}>
                  Read again
                </button>
              </div>
            )}
          </>
        ) : null}

        {/* The question waits until the cards are read or skipped (0193). */}
        {!showCards ? (
          <>
            <StartLabel>Where are your posts now?</StartLabel>
            {!chosen || changing ? (
              <fieldset className="m-0 min-w-0 border-0 p-0">
                <legend className="px-0 pb-1 pt-2 text-[12.5px] text-ink-3">Pick one. You can change it later.</legend>
                {paths.map((p) => (
                  <label
                    key={p.value}
                    className="grid cursor-pointer grid-cols-[22px_1fr] gap-x-2.5 border-b border-rule py-3 [&:hover_b]:underline [&:hover_b]:decoration-field [&:hover_b]:underline-offset-[3px]"
                  >
                    <input
                      type="radio"
                      name="start-path"
                      value={p.value}
                      checked={g.path === p.value}
                      onChange={() => {
                        startStore.setPath(p.value)
                        setChanging(false)
                      }}
                      className="mt-[3px] size-[15px] accent-ink"
                    />
                    <span>
                      <b className="block text-[14.5px] tracking-tight text-ink">{p.title}</b>
                      <span className="block text-[13px] text-ink-3">{p.detail}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            ) : (
              <div className="flex flex-wrap items-baseline gap-3 border-b border-rule py-3 text-[14.5px] font-semibold text-ink">
                <span>{chosen.title}</span>
                <button type="button" className={inkVerbClass} onClick={() => setChanging(true)}>
                  Change
                </button>
              </div>
            )}
          </>
        ) : null}

        {!showCards && chosen ? (
          <>
            <StartLabel>{live ? 'Done' : 'Getting started'}</StartLabel>
            <ol className="m-0 list-none p-0">{rows}</ol>
          </>
        ) : null}

        {live ? (
          <>
            <StartLabel>When you’re ready</StartLabel>
            <ul className="m-0 list-none p-0">
              {later.map((r) => (
                <li
                  key={r.title}
                  className="grid grid-cols-[22px_1fr] items-center gap-x-2.5 border-b border-rule py-[13px] sm:grid-cols-[22px_1fr_auto]"
                >
                  <span />
                  <div>
                    <div className="text-[14.5px] font-bold tracking-tight text-ink">
                      {r.title}
                      <span className="ml-1.5 text-[12.5px] font-semibold text-ink-3">Optional</span>
                    </div>
                    <div className="max-w-[56ch] text-[13px] text-ink-2">{r.detail}</div>
                  </div>
                  <div className="col-start-2 mt-2 sm:col-start-auto sm:mt-0 sm:justify-self-end">
                    <button type="button" className={quietPillClass} onClick={() => go(r.to)}>
                      {r.label}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3.5">
          <span className="text-[12.5px] text-ink-3">
            Closing this keeps your place. Reopen it from <b className="text-ink-2">Getting started</b> in the
            sidebar.
          </span>
          <DialogClose className={cn(inkVerbClass, 'text-[13.5px]')}>Not now</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default StartModal
