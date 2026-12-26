import { useMemo, useState, type FC } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import { useItems } from '@seedprotocol/react'
import { UNNAMED, type CanonicalHome } from '@permapress/imprint'
import { useFullScreen } from '~/components/Layout/AppLayout'
import RepublishTab from '~/components/Republish/RepublishTab'
import { republishPath } from '~/components/Republish/RepublishStart'
import { useFeature } from '~/helpers/features'
import { tabLabel } from '~/helpers/republishView'
import { usePremiumEntitlement } from '~/hooks/usePremiumEntitlement'
import { useRepublish } from '~/hooks/useRepublish'

/**
 * A Re-publish made from the Auto-publish list, before discovery has made its pipeline: the
 * same tab without Setup. Once the Re-publish names a pipeline, the page moves to its tab.
 */
const RepublishPage: FC = () => {
  useFullScreen()
  const { migrationId: param } = useParams<{ migrationId: string }>()
  const migrationId = param && /^\d+$/.test(param) ? Number(param) : null
  const archiveMigration = useFeature('archive-migration')
  const redesign = useFeature('auto-publish-redesign')
  const on = archiveMigration && redesign
  const r = useRepublish({ pipelineId: null, migrationId, enabled: on && migrationId != null })
  const entitlement = usePremiumEntitlement()
  const [home, setHome] = useState<CanonicalHome>('source')
  const { items } = useItems({ modelName: 'Publication', includeEas: true, addressFilter: 'owned' })
  const publicationRow = useMemo(() => {
    const uid = r.migration?.publicationSeedUid
    return ((items ?? []) as unknown as ({ seedUid?: string; name?: string } & Record<string, unknown>)[]).find(
      (p) => uid && p.seedUid === uid,
    )
  }, [items, r.migration?.publicationSeedUid])
  const publicationName = publicationRow?.name?.trim() || UNNAMED.Publication

  if (migrationId == null) return <Navigate to="/auto-publish" replace />
  if (r.migration?.pipelineId != null) return <Navigate to={republishPath(r.migration)} replace />

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line px-5 py-2.5">
        <div className="flex min-w-0 items-baseline gap-1.5">
          <Link
            to="/auto-publish"
            className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-ink-2 hover:text-ink"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            Back to Auto-publish
          </Link>
          <span aria-hidden className="text-ink-3">
            /
          </span>
          <h1 className="truncate text-[15px] font-bold tracking-tight text-ink">
            {r.migration ? `Re-publish from ${r.migration.site}` : 'Re-publish'}
          </h1>
        </div>
        <nav className="flex gap-1" aria-label="Sections">
          <span className="px-3 py-2.5 text-[13.5px] font-semibold text-ink shadow-[inset_0_-2px_0_var(--ink)]" aria-current="page">
            {tabLabel(r.migration)}
          </span>
        </nav>
      </header>
      {on ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <RepublishTab
            r={r}
            needsPremium={!entitlement.loading && !entitlement.isPremium}
            feedSite=""
            publicationName={publicationName}
            home={home}
            onHome={setHome}
            publication={publicationRow?.seedUid ? { seedUid: publicationRow.seedUid, data: publicationRow } : null}
          />
        </div>
      ) : null}
    </div>
  )
}

export default RepublishPage
