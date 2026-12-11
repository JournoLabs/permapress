import { createContext, useContext, type ReactNode } from 'react'
import type { PublishPendingDiffContextValue } from '~/hooks/usePublishPendingDiff'

/**
 * When set (e.g. around edit forms + publish controls), `FormField` and related
 * controls can show per-field markers when head metadata differs from the last attestation. When null,
 * those markers are hidden.
 */
export const PublishPendingDiffContext = createContext<PublishPendingDiffContextValue | null>(null)

export function usePublishPendingDiffContextOptional(): PublishPendingDiffContextValue | null {
  return useContext(PublishPendingDiffContext)
}

type ProviderProps = {
  value: PublishPendingDiffContextValue
  children: ReactNode
}

export function PublishPendingDiffProvider({ value, children }: ProviderProps) {
  return (
    <PublishPendingDiffContext.Provider value={value}>{children}</PublishPendingDiffContext.Provider>
  )
}
