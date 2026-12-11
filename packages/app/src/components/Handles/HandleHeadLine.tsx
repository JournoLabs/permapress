import { useState, type FC } from 'react'
import { Link } from 'react-router'
import { useFeature } from '~/helpers/features'
import { HANDLE_PRICE, liveHandles, nextClaim } from '~/helpers/handles'
import { settingsPath } from '~/pages/settingsTabs'
import { underlineActionClass } from '~/components/ui/button'
import { cn } from '~/lib/utils'
import { HandleSheet, type HandleSheetIntent } from './HandleSheet'
import { HandleAddress, InlineAction } from './parts'
import { useHandles } from './useHandles'

const linkClass = cn(underlineActionClass, 'font-bold text-ink')

const SettingsLink: FC<{ children: string }> = ({ children }) => (
  <Link to={settingsPath('handles')} className={linkClass}>
    {children}
  </Link>
)

/**
 * The line under a page's address (0285, 0303): its handles, or the offer to give it one, included
 * with Premium or at the one-time price. Only for a page on the host, since a handle can open
 * nothing else. Nothing without a session, or where handles can't be bought.
 */
const HandleHeadLineInner: FC<{ seedUid: string }> = ({ seedUid }) => {
  const handles = useHandles()
  const { list, standing } = handles
  const [sheet, setSheet] = useState<HandleSheetIntent | null>(null)
  if (!list || !standing) return null

  const here = liveHandles(list).filter((h) => h.seedUid.toLowerCase() === seedUid.toLowerCase())
  let line
  if (here.length) {
    line = here.map((h) => (
      <p key={h.handle} className="m-0">
        <HandleAddress handle={h.handle} hostClassName="text-ink" /> · handle ·{' '}
        <SettingsLink>Handles in Settings</SettingsLink>
      </p>
    ))
  } else if (nextClaim(standing, list) !== 'none') {
    const cost = nextClaim(standing, list) === 'included' ? 'included with Premium' : HANDLE_PRICE
    line = (
      <p className="m-0">
        <InlineAction onClick={() => setSheet({ mode: 'claim', seedUid })}>Give this page a handle</InlineAction> ·{' '}
        {cost}
      </p>
    )
  } else {
    // No included claim left and this deployment sells no handles.
    return null
  }

  return (
    <div className="mt-1.5 flex flex-col gap-0.5 text-[12.5px] text-ink-3">
      {line}
      <HandleSheet intent={sheet} handles={handles} onClose={() => setSheet(null)} />
    </div>
  )
}

const HandleHeadLine: FC<{ seedUid: string | undefined; live: boolean }> = ({ seedUid, live }) => {
  const on = useFeature('handles')
  if (!on || !live || !seedUid) return null
  return <HandleHeadLineInner seedUid={seedUid} />
}

export default HandleHeadLine
