import type { FC, ReactNode } from 'react'
import type { TestAnswerKind } from '~/helpers/testAnswer'
import { cn } from '~/lib/utils'

const ring = <circle cx="8" cy="8" r="6.7" />

const ICONS: Record<TestAnswerKind | 'waiting', { className: string; mark: ReactNode }> = {
  publish: { className: 'text-ink', mark: <>{ring}<path d="m5.2 8.2 2 2 3.7-4.2" /></> },
  hold: {
    className: 'text-ink',
    mark: <><circle cx="8" cy="8" r="7.5" fill="currentColor" stroke="none" /><path d="M6.2 5.4v5.2M9.8 5.4v5.2" stroke="var(--paper)" /></>,
  },
  skip: { className: 'text-ink-3', mark: <><circle cx="8" cy="8" r="6.7" strokeDasharray="2.6 2.6" /><path d="M5.4 8h5.2" /></> },
  fail: { className: 'text-fail', mark: <>{ring}<path d="m5.8 5.8 4.4 4.4m0-4.4-4.4 4.4" /></> },
  waiting: { className: 'text-field', mark: ring },
}

/** An answer's mark, or an empty ring for an item without one. Only *Would fail* has a colour. */
export const AnswerIcon: FC<{ kind: TestAnswerKind | 'waiting' }> = ({ kind }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.6}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={cn('size-4 shrink-0', ICONS[kind].className)}
  >
    {ICONS[kind].mark}
  </svg>
)

export const TestingSpinner: FC = () => (
  <span
    aria-hidden="true"
    className="block size-3.5 shrink-0 animate-spin rounded-full border-2 border-line border-t-ink motion-reduce:animate-none"
  />
)
