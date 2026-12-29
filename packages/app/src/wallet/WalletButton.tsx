import { useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties, type FC } from 'react'
import { Info } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import { signIn, useSigningIn } from '~/wallet'

/*
 * Where the connect button goes, and what holds its place until the wallet provider has loaded.
 */

let mark: HTMLElement | null = null
const listeners = new Set<() => void>()

function setMark(next: HTMLElement | null): void {
  mark = next
  for (const listener of listeners) listener()
}

/** The element `WalletHost` draws the button in, or null on a page without one. */
export function useWalletMark(): HTMLElement | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => mark,
  )
}

/** Marks where the connect button goes. `WalletHost` draws it, so it outlives the shell around it. */
export const WalletButton: FC = () => {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const mine = ref.current
    setMark(mine)
    return () => {
      if (mark === mine) setMark(null)
    }
  }, [])
  return <span ref={ref} className="contents" />
}

export const chromePillBase: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 7,
  padding: '6px 14px',
  borderRadius: 9999,
  fontSize: 12.5,
  fontWeight: 700,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  minWidth: 0,
  height: 'auto',
  lineHeight: 1.2,
  boxShadow: 'none',
}

/** Disconnected — quiet chrome outline (0092). */
export const connectPillStyle: CSSProperties = {
  ...chromePillBase,
  border: '1px solid var(--line)',
  background: 'var(--paper)',
  color: 'var(--ink)',
}

/** *with Seed* drops under 640px; the ⓘ beside it stays (0297). */
export const SignInLabel: FC = () => (
  // One inline span: the pill is a flex row with a gap, which would split two text nodes.
  <span>
    Sign in<span className="imprint-connect__seed"> with Seed</span>
  </span>
)

/** Why the code comes from Seed Protocol. Click, not hover: the top bar is on touch screens too (0297). */
export const WhySeed: FC = () => (
  <Popover>
    <PopoverTrigger
      type="button"
      aria-label="Why Seed?"
      className="imprint-why-seed inline-flex size-7 shrink-0 items-center justify-center rounded-full text-ink-2 hover:bg-wash hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      <Info aria-hidden="true" className="size-4" strokeWidth={1.75} />
    </PopoverTrigger>
    <PopoverContent align="end" className="w-auto max-w-72 rounded-none p-3 text-[12.5px] leading-snug text-ink-2">
      PermaPress publishes through Seed Protocol, so you sign in with a Seed account, and a sign-in code
      sent by email comes from Seed Protocol. Other apps built on Seed will use the same account.
    </PopoverContent>
  </Popover>
)

/**
 * Until the provider's own button arrives: the pill thirdweb draws while its text loads, or, when
 * the provider couldn't be loaded, a Sign in that tries again.
 */
export const PlaceholderButton: FC<{ failed: boolean }> = ({ failed }) => {
  const signingIn = useSigningIn()
  const waiting = !failed || signingIn
  return (
    <span className="inline-flex items-center gap-1">
      <button
        type="button"
        className="imprint-connect"
        style={connectPillStyle}
        disabled={waiting}
        aria-busy={waiting}
        onClick={() => void signIn()}
      >
        {/* thirdweb's spinner is --paper on --paper, so only its size shows. */}
        {waiting ? <span className="size-4" /> : <SignInLabel />}
      </button>
      {waiting ? null : <WhySeed />}
    </span>
  )
}
