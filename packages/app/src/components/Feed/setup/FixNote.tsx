import type { FC, Ref } from 'react'
import { AnswerIcon } from '~/components/Feed/setup/AnswerIcon'
import { underlineActionClass } from '~/components/ui/button'
import type { TestAnswerKind } from '~/helpers/testAnswer'

type Props = {
  /** Takes the focus when a fix opens its step. */
  ref?: Ref<HTMLDivElement>
  kind: TestAnswerKind
  /** The tested item's title. */
  title: string
  /** What the test said of it. */
  line: string
  /** Said once the settings differ from when the fix was opened. */
  change: string | null
  onBack: () => void
}

/** Over a step a test's fix opened: which item sent the author here, and the way back. */
const FixNote: FC<Props> = ({ ref, kind, title, line, change, onBack }) => (
  <div ref={ref} tabIndex={-1} className="flex gap-2.5 rounded-[10px] border border-line px-3.5 py-3 text-[13px] text-ink-2 outline-none">
    <span className="pt-0.5">
      <AnswerIcon kind={kind} />
    </span>
    <div className="min-w-0 flex-1 break-words">
      <p>
        <b className="text-ink">{title}</b>
      </p>
      <p>{line}</p>
      <p aria-live="polite" className="font-semibold text-ink">
        {change}
      </p>
      <button type="button" className={`mt-1.5 text-[12.5px] ${underlineActionClass}`} onClick={onBack}>
        Back to the test
      </button>
    </div>
  </div>
)

export default FixNote
