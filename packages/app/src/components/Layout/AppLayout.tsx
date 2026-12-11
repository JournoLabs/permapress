import { createContext, useContext, useLayoutEffect, useState, type FC, type PropsWithChildren } from 'react'
import KeyRemovalNotice from '~/components/Layout/KeyRemovalNotice'
import TopBar from '~/components/Layout/TopBar'
import LeftNav from '~/components/Nav/LeftNav'

type AppLayoutProps = PropsWithChildren

const FullScreenContext = createContext<(on: boolean) => void>(() => {})

/**
 * While the calling page is mounted, the shell drops the top bar, the left nav and its padding,
 * and the page owns the whole window, including its own way back (0298).
 */
export function useFullScreen(): void {
  const setFullScreen = useContext(FullScreenContext)
  // Layout effect: the chrome is gone before the first paint, not one frame later.
  useLayoutEffect(() => {
    setFullScreen(true)
    return () => setFullScreen(false)
  }, [setFullScreen])
}

const AppLayout: FC<AppLayoutProps> = ({ children }) => {
  const [fullScreen, setFullScreen] = useState(false)

  return (
    <FullScreenContext.Provider value={setFullScreen}>
      {fullScreen ? null : <TopBar />}
      {fullScreen ? null : <LeftNav />}

      {/* One tree either way, so switching never remounts the page. */}
      <div id="app-content" className={fullScreen ? undefined : 'lg:pl-60'} data-full-screen={fullScreen || undefined}>
        <main className={fullScreen ? undefined : 'pt-[22px] pb-10'}>
          <div className={fullScreen ? undefined : 'px-4 sm:px-6 lg:px-8'}>
            {fullScreen ? null : <KeyRemovalNotice />}
            {children}
          </div>
        </main>
      </div>
    </FullScreenContext.Provider>
  )
}

export default AppLayout
