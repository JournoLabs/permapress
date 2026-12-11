import type { ReactNode } from 'react'
import { PREVIEW_PAGE } from '~/components/Preview/ManagePreviewPage'
import type { PreviewSpec } from '~/components/Manage/PublishHeadActions'
import type { LivePage } from '~/helpers/livePage'
import type { ManageModel } from '~/hooks/useManageLivePage'

type Args = {
  modelName: ManageModel
  seedLocalId?: string
  seedUid?: string
  /** The name in the form now, as the head prints it. */
  title: string
  livePage: LivePage | null
  hasEdits: boolean
}

const Address = ({ page }: { page: LivePage }) => (
  <span className="font-mono text-[11.5px] text-ink-2">{page.address}</span>
)

/** A draft has nothing in it yet; say so once rather than let the empty page explain (0188). */
const DRAFT_NOTE: Partial<Record<ManageModel, string>> = {
  Publication: 'No posts until one is published into it',
  Identity: 'No posts until this name signs one',
}

/** The guest bar's one fact (0179): the address comes from the last published version (0182). */
export function previewFact(livePage: LivePage | null, hasEdits: boolean): ReactNode {
  if (!livePage) return 'Not published · the address is set when you publish'
  if (hasEdits)
    return (
      <>
        Your edits, not published · live page is <Address page={livePage} />
      </>
    )
  return (
    <>
      This version is live at <Address page={livePage} />
    </>
  )
}

/** The Preview guest for a publication, portfolio or identity manage page (0188). */
export function managePreview({
  modelName,
  seedLocalId,
  seedUid,
  title,
  livePage,
  hasEdits,
}: Args): PreviewSpec {
  const fact = previewFact(livePage, hasEdits)
  const Page = PREVIEW_PAGE[modelName]
  return {
    backLabel: 'Edit',
    title,
    fact,
    note: livePage ? undefined : DRAFT_NOTE[modelName],
    frameTitle: `Preview of the public ${modelName.toLowerCase()} page`,
    page: <Page seedLocalId={seedLocalId} seedUid={seedUid} address={livePage?.address} />,
  }
}
