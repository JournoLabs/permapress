import { useEffect, useLayoutEffect, useRef, useState, type FC } from 'react'
import { createPortal } from 'react-dom'
import { ThirdwebProvider, useActiveWallet, useDisconnect } from 'thirdweb/react'
import { readUserChoseDisconnect } from '~/helpers/syncInAppWalletAuthToken'
import { registerWalletHost } from '~/wallet/store'
import ImprintConnectButton, { endSession, useImprintSignIn } from '~/wallet/thirdweb/ImprintConnectButton'
import { SessionBridge } from '~/wallet/thirdweb/SessionBridge'
import { useSyncInAppAuthTokenOnConnect } from '~/wallet/thirdweb/useSyncInAppAuthTokenOnConnect'

/**
 * Everything that needs Thirdweb's connection, inside its one provider. `WalletHost` loads it after
 * the first render. The connect button is drawn in `mark`, and a page without one has no button, so
 * nothing there looks for an earlier session.
 */
const ThirdwebHost: FC<{ mark: HTMLElement | null }> = ({ mark }) => (
  <ThirdwebProvider>
    <Connection mark={mark} />
  </ThirdwebProvider>
)

const Connection: FC<{ mark: HTMLElement | null }> = ({ mark }) => {
  useSyncInAppAuthTokenOnConnect()
  const signIn = useImprintSignIn()
  const wallet = useActiveWallet()
  const { disconnect } = useDisconnect()
  const endRef = useRef<(() => Promise<void>) | null>(null)

  const signOut = () => {
    if (wallet) disconnect(wallet)
    return (endRef.current ?? endSession)()
  }

  // Thirdweb starts looking for an earlier session in the button's first effect, after the paint.
  // The pages are already drawn by then, so until it starts they are told one may come back.
  const [buttonDrawn, setButtonDrawn] = useState(false)
  useEffect(() => {
    if (mark) setButtonDrawn(true)
  }, [mark])
  const restoreAhead = Boolean(mark) && !buttonDrawn && !readUserChoseDisconnect()

  // Registered once: registering again would end a sign-in that is open.
  const latest = useRef({ signIn, signOut })
  latest.current = { signIn, signOut }
  useLayoutEffect(
    () =>
      registerWalletHost({
        signIn: (title) => latest.current.signIn(title),
        signOut: () => latest.current.signOut(),
      }),
    [],
  )

  return (
    <>
      <SessionBridge restoreAhead={restoreAhead} />
      {mark && createPortal(<ImprintConnectButton endRef={endRef} />, mark)}
    </>
  )
}

export default ThirdwebHost
