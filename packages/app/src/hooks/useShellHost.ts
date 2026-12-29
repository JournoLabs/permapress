import { useLogRocketIdentify } from '~/hooks/useLogRocketIdentify'
import { useRunHoldsHost } from '~/hooks/useRunHold'
import { useRunsHost } from '~/services/runs/useRunsHost'

/** What every shell hosts once: who is signed in, for replays, and the runs with what they hold (0262). */
export function useShellHost(): void {
  useLogRocketIdentify()
  useRunsHost()
  useRunHoldsHost()
}
