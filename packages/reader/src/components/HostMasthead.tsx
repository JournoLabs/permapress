import type { FC } from 'react'
import { NETWORK_PATH } from '@permapress/imprint'
import { APPLY_LINK } from './HostFooter'
import Masthead from './Masthead'

export type HostMastheadProps = {
  /** Reading-tier default `/network` (0102); company pages pass `/`. */
  wordmarkHref?: string
}

/** The wordmark owns every host page that is not a title's (0063, 0095). */
const HostMasthead: FC<HostMastheadProps> = ({ wordmarkHref = NETWORK_PATH }) => (
  <Masthead
    variant="host"
    wordmarkHref={wordmarkHref}
    openAppHref={APPLY_LINK.href}
    openAppLabel={APPLY_LINK.label}
  />
)

export default HostMasthead
