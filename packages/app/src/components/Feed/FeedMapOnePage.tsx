import type { FC } from 'react'
import type { FeedMapLayoutProps } from '~/components/Feed/feedMapLayout'
import FeedSection from '~/components/Feed/FeedSection'
import MapSection from '~/components/Feed/MapSection'
import PublicationSection from '~/components/Feed/PublicationSection'
import ResolvePreviewPanel from '~/components/Feed/ResolvePreviewPanel'
import SupportBanner from '~/components/Feed/SupportBanner'
import WhenSection from '~/components/Feed/WhenSection'
import PageContainer from '~/components/Page/PageContainer'
import PageHeader from '~/components/Page/PageHeader'
import { isWhenActive } from '~/helpers/feedMapWhen'
import {
  feedMapDescription,
  feedMapTitle,
  pipelineStatusLine,
  supportChangedFact,
} from '~/helpers/feedPipelineFacts'
import { supportErrorSentence } from '~/support/supportCopy'

/** The feed map as one column of sections, drawn while `auto-publish-redesign` is off. */
const FeedMapOnePage: FC<FeedMapLayoutProps> = ({
  support,
  status,
  persistDraft,
  sample,
  map,
  publication,
  pipe,
  runs,
  authors,
  guest,
  facts: { feedAnswered, needsPremium, linkFact },
  parts: { dialogs, more, commitRow, runsSection, linkBack, premiumNeededFact },
}) => {
  const { busy } = status
  const { sources, feedItems, feedUrl, setFeedUrl } = sample
  const { mappings } = map
  const { hasPublication } = publication
  const { pipeline } = pipe

  return (
    <PageContainer className="max-w-4xl">
      {support.session ? (
        <SupportBanner
          ownerAddress={support.session.ownerAddress}
          running={support.running}
          refusal={support.refusal}
        />
      ) : null}
      <PageHeader
        title={feedMapTitle({ channelTitle: sample.channelTitle, feedUrl })}
        description={feedMapDescription({
          publicationName: publication.displayName,
          whenActive: isWhenActive(map.publishWhen),
          enabled: Boolean(pipeline?.enabled),
        })}
        actions={more}
      />
      {supportChangedFact(pipeline?.supportChangedAt) ? (
        <p className="mt-1.75 text-[12.5px] text-ink-3">{supportChangedFact(pipeline?.supportChangedAt)}</p>
      ) : null}
      {linkFact ? <p className="mt-1.75 text-[12.5px] text-ink">{linkFact}</p> : null}

      <fieldset disabled={Boolean(support.refusal)} className="m-0 min-w-0 border-0 p-0">
      <div className="mt-9 space-y-8">
        <FeedSection
          feedUrl={feedUrl}
          onFeedUrlChange={(value) => {
            setFeedUrl(value)
            persistDraft({ feedUrl: value })
          }}
          busy={busy}
          needsPremium={needsPremium}
          onLoadSample={() => void sample.handlePreview()}
          feedItems={feedItems}
          sampleIndex={sample.sampleIndex}
          samplePickerOpen={sample.samplePickerOpen}
          onSamplePickerOpenChange={sample.setSamplePickerOpen}
          onSelectSample={(index) => void sample.selectSampleIndex(index)}
          resolveFacts={sample.resolveFacts}
          linkBack={linkBack}
        >
          {sources.length === 0 && pipeline ? (
            <>
              <p className="mt-2 text-[12.5px] text-ink-3">
                {pipelineStatusLine({ pipeline, statusNote: null, needsPremium })}
                {needsPremium ? '' : ' Load sample to restore the map.'}
              </p>
              {needsPremium ? <div className="mt-2">{premiumNeededFact}</div> : null}
            </>
          ) : null}
        </FeedSection>

        {sources.length > 0 ? (
          <WhenSection
            when={map.publishWhen}
            sources={map.mapperSources}
            disabled={busy}
            onChange={map.handleWhenChange}
          />
        ) : null}

        {feedAnswered ? (
          <PublicationSection
            choice={publication}
            busy={busy}
            supportActive={support.active}
            recordsError={support.recordsError}
          />
        ) : null}

        {hasPublication && sources.length > 0 ? (
          <MapSection
            sources={map.mapperSources}
            mappings={mappings}
            onChange={map.handleMappingsChange}
            onAutoMap={map.handleHostAutoMap}
            renderRowAccessory={guest.renderRowAccessory}
            renderRowExpansion={guest.renderRowExpansion}
            renderLookup={authors.renderLookup}
          >
            {guest.resolvePreview ? (
              <ResolvePreviewPanel
                preview={guest.resolvePreview}
                onMediaError={guest.onFilePreviewMediaError}
              />
            ) : null}
            {commitRow}
            {pipeline || status.statusNote ? (
              <p className="mt-2 text-[12.5px] text-ink-3" aria-live="polite">
                {pipelineStatusLine({ pipeline, statusNote: status.statusNote, needsPremium })}
              </p>
            ) : null}
          </MapSection>
        ) : null}

        {status.error ? (
          <p className="text-[12.5px] text-danger" role="alert">
            {supportErrorSentence(status.error) ?? status.error}
          </p>
        ) : null}

        {pipeline || runs.runs.length > 0 || pipe.automationActive ? (
          runsSection
        ) : null}
      </div>
      </fieldset>

      {dialogs}
    </PageContainer>
  )
}

export default FeedMapOnePage
