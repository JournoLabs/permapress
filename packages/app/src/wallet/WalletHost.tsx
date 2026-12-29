import { Component, useEffect, useRef, useState, type FC, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { loadWalletHost, resetWalletState, setWalletHostLoader, setWalletState } from './store'
import { PlaceholderButton, useWalletMark } from './WalletButton'

type LoadedHost = FC<{ mark: HTMLElement | null }>

type Props = { load?: () => Promise<{ default: LoadedHost }> }

const loadThirdweb = () => import('./thirdweb/ThirdwebHost')

/**
 * Outside the routes, so an error in the host would otherwise take the whole app down. Thirdweb
 * restores a session once per page load, so after a break the author signs in again or reloads.
 */
class HostBoundary extends Component<{ onBroken: (err: unknown) => void; children: ReactNode }> {
  state = { broken: false }
  static getDerivedStateFromError() {
    return { broken: true }
  }
  componentDidCatch(err: unknown) {
    this.props.onBroken(err)
  }
  render() {
    return this.state.broken ? null : this.props.children
  }
}

/**
 * Mounts the wallet provider once, beside the router. Its code loads after the first render, so the
 * app doesn't wait for it and isn't mounted again when it arrives.
 */
export const WalletHost: FC<Props> = ({ load = loadThirdweb }) => {
  const mark = useWalletMark()
  const [Host, setHost] = useState<LoadedHost | null>(null)
  const [failed, setFailed] = useState(false)
  /** Settles the load now being drawn: true once the host is mounted, false when it broke. */
  const drawn = useRef((_ok: boolean) => {})

  useEffect(() => {
    let mounted = true
    const fail = (err: unknown) => {
      console.warn('[WalletHost] Couldn’t load sign-in:', err)
      if (!mounted) return
      setFailed(true)
      setWalletState({ status: 'signed-out', session: null })
    }
    const stop = setWalletHostLoader(async () => {
      setFailed(false)
      try {
        const loaded = await load()
        if (!mounted) return false
        const settled = new Promise<boolean>((resolve) => (drawn.current = resolve))
        setHost(() => loaded.default)
        return await settled
      } catch (err) {
        fail(err)
        return false
      }
    })
    void loadWalletHost()
    return () => {
      mounted = false
      stop()
      resetWalletState()
    }
  }, [load])

  // After the host's own effects, which register it.
  useEffect(() => {
    if (Host) drawn.current(true)
  }, [Host])

  if (Host) {
    return (
      <HostBoundary
        onBroken={(err) => {
          console.warn('[WalletHost] Sign-in broke:', err)
          setHost(null)
          setFailed(true)
          setWalletState({ status: 'signed-out', session: null })
          drawn.current(false)
        }}
      >
        <Host mark={mark} />
      </HostBoundary>
    )
  }
  return mark && createPortal(<PlaceholderButton failed={failed} />, mark)
}
