import type { FC, ReactNode } from 'react'

export type IndexArchiveProps = {
  /** The sentence under *No posts yet*. */
  empty: string
  /** Null while the list is still arriving: nothing is drawn, and nothing claims it is empty (0164). */
  children: ReactNode[] | null
}

/** The list under a publication or identity head: newest first, or a fact when empty (0054, 0062). */
const IndexArchive: FC<IndexArchiveProps> = ({ empty, children }) => (
  <main className="mx-auto w-full max-w-[720px] px-5 pb-4 pt-2 sm:px-8">
    <p className="text-[13px] font-bold text-ink">Posts</p>
    <div className="mt-3.5">
      {children == null ? null : children.length === 0 ? (
        <div className="py-9 text-[14.5px] leading-relaxed text-ink-2">
          <p className="text-[15.5px] font-bold tracking-[-0.015em] text-ink">No posts yet</p>
          <p className="mt-1.5 max-w-[44ch]">{empty}</p>
        </div>
      ) : (
        children
      )}
    </div>
  </main>
)

export default IndexArchive
