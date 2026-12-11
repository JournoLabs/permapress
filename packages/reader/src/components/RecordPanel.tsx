import type { FC, ReactNode } from 'react'
import {
  arweaveTxFromMedia,
  changesSinceFirst,
  easAttestationUrl,
  explorerAddressUrl,
  formatSealDate,
  formatSealDateTime,
  gatewayUrlForTx,
  getChainProfile,
  postHtmlField,
  postPublishedTimeMs,
  publishChangeLabel,
  portfolioChangesSinceFirst,
  publishPath,
  shortenHex,
  type PortfolioPublish,
  type PortfolioPublishSection,
  type PostPublish,
  type SeedRef,
} from '@permapress/imprint'
import Seal from './Seal'

export type RecordPanelPost = SeedRef & {
  timeCreated: number
  versionUid?: string
  attester?: string
}

export type RecordPanelProps = {
  post: RecordPanelPost
  /** The post's Publishes, newest first (0253). Empty when they couldn't be read. */
  history?: readonly PostPublish[]
  /** The path of the page this panel is on; version pages hang off it. */
  path?: string
  /** False when the author hid earlier versions on this host (0258). The record still says so. */
  earlierVersionsShown?: boolean
}

const LINK = 'font-mono text-[12px] underline underline-offset-2 break-all'

/** A uid or transaction. Copy is drawn hidden: the host's script shows it where it can work. */
const Proof: FC<{ label: string; value: string; href: string | null; seal?: boolean; shorten?: [number, number] }> = ({
  label,
  value,
  href,
  seal = false,
  shorten = [6, 4],
}) => {
  const text = shortenHex(value, ...shorten)
  return (
    <div className="record-proof">
      <dt className="text-ink-3">{label}</dt>
      <dd className="flex min-w-0 items-baseline justify-between gap-2">
        {href ? (
          <a
            href={href}
            rel="noreferrer"
            target="_blank"
            className={seal ? `${LINK} text-seal decoration-seal` : `${LINK} text-ink decoration-line`}
          >
            {text}
          </a>
        ) : (
          <span className="font-mono text-[12px] text-ink">{text}</span>
        )}
        <button type="button" hidden data-copy={value} className="shrink-0 bg-transparent p-0 text-[11.5px] text-ink-3 hover:text-ink">
          Copy
        </button>
      </dd>
    </div>
  )
}

const Attestation: FC<{ label: string; uid: string }> = ({ label, uid }) => (
  <Proof label={label} value={uid} href={easAttestationUrl(uid)} seal />
)

const StoredFile: FC<{ label: string; tx: string }> = ({ label, tx }) => (
  <Proof label={label} value={tx} href={gatewayUrlForTx(tx)} shorten={[5, 4]} />
)

const SectionLabel: FC<{ children: ReactNode }> = ({ children }) => (
  <div className="record-section font-mono text-[11px] uppercase tracking-[0.04em] text-ink-3">{children}</div>
)

function originalPage(data: Record<string, unknown>): { href: string; text: string; host: string } | null {
  const value = data.importUrl ?? data.import_url
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    return { href: url.href, text: `${url.host}${url.pathname === '/' ? '' : url.pathname}`, host: url.host }
  } catch {
    return null
  }
}

const PublishRow: FC<{ publish: PostPublish; first: boolean; current: boolean; path?: string; below?: PostPublish }> = ({
  publish,
  first,
  current,
  path,
  below,
}) => (
  <li className={current ? 'record-row record-row-current' : 'record-row'}>
    <details open={current}>
      <summary className="cursor-pointer list-none">
        <span className="flex items-baseline justify-between gap-2 text-[14px] font-semibold text-ink">
          <span>{formatSealDateTime(publish.at)}</span>
          {current ? <span className="text-[11.5px] font-medium text-ink-3">Current</span> : null}
        </span>
        <span className="mt-px block text-[12.5px] text-ink-2">{publishChangeLabel(publish, first)}</span>
      </summary>
      {path && (!first || !current) ? (
        <div className="mt-2 flex flex-wrap gap-3.5 text-[12.5px] font-semibold">
          {!first ? (
            <a href={`${publishPath(path, publish)}/changes`} className="text-ink underline decoration-line underline-offset-2">
              What changed
            </a>
          ) : null}
          {!current ? (
            <a href={publishPath(path, publish)} className="text-ink underline decoration-line underline-offset-2">
              Read this version
            </a>
          ) : null}
        </div>
      ) : null}
      <dl className="mt-2 border-t border-rule pt-1.5 text-[12.5px]">
        <Attestation label="Version" uid={publish.versionUid} />
        {publish.sharesVersion && below ? (
          <p className="py-1 text-[12px] text-ink-3">Same Version as the row below, updated by new property attestations.</p>
        ) : null}
        {publish.properties.map((p) => (
          <Attestation key={p.attestationUid} label={p.property} uid={p.attestationUid} />
        ))}
        {publish.bodyTx ? <StoredFile label="Body" tx={publish.bodyTx} /> : null}
        {publish.featureTx ? <StoredFile label="Feature image" tx={publish.featureTx} /> : null}
      </dl>
    </details>
  </li>
)

/** The record, asked for from the dateline (0094): a head, then one timeline (0252). */
const RecordPanel: FC<RecordPanelProps> = ({ post, history = [], path, earlierVersionsShown = true }) => {
  const published = formatSealDateTime(postPublishedTimeMs(post.data, post.timeCreated))
  const original = originalPage(post.data)
  const attester = post.attester
  const contentTx = arweaveTxFromMedia(postHtmlField(post.data))
  const importAttestation = history
    .flatMap((p) => p.properties)
    .find((p) => p.property === 'import_url')?.attestationUid
  const rows = earlierVersionsShown ? history : history.slice(0, 1)
  const changes = changesSinceFirst(history)

  return (
    <div id="record-panel" popover="auto" role="dialog" aria-labelledby="record-panel-title" className="record-panel">
      <div className="flex items-center justify-between gap-4">
        <h2
          id="record-panel-title"
          className="flex items-center gap-2 text-[15px] font-bold leading-none tracking-[-0.01em] text-ink"
        >
          <Seal size={15} />
          Published
        </h2>
        <button
          type="button"
          className="shrink-0 bg-transparent p-0 text-[13.5px] font-semibold text-ink-2 hover:text-ink"
          popoverTarget="record-panel"
          popoverTargetAction="hide"
        >
          Close
        </button>
      </div>

      <dl className="mt-6 text-[12.5px]">
        {original ? (
          <div className="record-proof">
            <dt className="text-ink-3">Original</dt>
            <dd className="min-w-0">
              <a href={original.href} rel="noreferrer" target="_blank" className="break-all text-[13px] text-ink underline decoration-line underline-offset-2">
                {original.text}
              </a>
              <span className="mt-0.5 block text-[12px] text-ink-3">Cited by the author.</span>
            </dd>
          </div>
        ) : null}
        <div className="record-proof">
          <dt className="text-ink-3">Published</dt>
          <dd className="text-ink">{published}</dd>
        </div>
        <Attestation label="Seed" uid={post.seedUid} />
        {attester ? (
          <Proof label="Signed by" value={attester} href={explorerAddressUrl(attester)} seal />
        ) : null}
        <div className="record-proof">
          <dt className="text-ink-3">Network</dt>
          <dd className="text-ink">{getChainProfile().name}</dd>
        </div>
        {history.length === 0 ? (
          <>
            {post.versionUid ? <Attestation label="Version" uid={post.versionUid} /> : null}
            {contentTx ? <StoredFile label="Body" tx={contentTx} /> : null}
          </>
        ) : null}
      </dl>

      {history.length > 0 ? (
        <>
          <SectionLabel>History</SectionLabel>
          <ol className="record-timeline m-0 list-none p-0">
            {rows.map((publish, i) => (
              <PublishRow
                key={`${publish.versionUid}-${publish.at}`}
                publish={publish}
                first={i === history.length - 1}
                current={i === 0}
                path={earlierVersionsShown ? path : undefined}
                below={rows[i + 1]}
              />
            ))}
            {!earlierVersionsShown && changes > 0 ? (
              <li className="record-row">
                <div className="text-[14px] font-semibold text-ink">Earlier versions</div>
                <p className="m-0 mt-px text-[12.5px] text-ink-2">
                  Changed {changes} {changes === 1 ? 'time' : 'times'} since{' '}
                  {formatSealDate(history[history.length - 1]!.at)}. Those versions are not shown on this site. Their
                  attestations stay public.
                </p>
              </li>
            ) : null}
            {original ? (
              <li className="record-row">
                <div className="text-[14px] font-semibold text-ink">Came from {original.host}</div>
                {importAttestation ? (
                  <dl className="mt-1 text-[12.5px]">
                    <Attestation label="import_url" uid={importAttestation} />
                  </dl>
                ) : null}
              </li>
            ) : null}
          </ol>
        </>
      ) : null}
    </div>
  )
}

export type PortfolioRecordPanelProps = {
  portfolio: SeedRef & { timeCreated: number; attester?: string }
  /** The portfolio's Publishes, newest first (0277). Empty when they couldn't be read. */
  history?: readonly PortfolioPublish[]
  /** False when the portfolio hid its earlier versions (0278). The record still says so. */
  earlierVersionsShown?: boolean
}

/** The clips a section's row added. More than three fold, so the row works without script (0277). */
const AddedClips: FC<{ clips: PortfolioPublishSection['addedClips'] }> = ({ clips }) => {
  const proofs = clips.map((clip) => (
    <Attestation key={clip.seedUid} label={clip.title || 'Clip'} uid={clip.seedUid} />
  ))
  if (proofs.length <= 3) return <>{proofs}</>
  return (
    <>
      {proofs.slice(0, 2)}
      <details>
        <summary className="cursor-pointer list-none py-1 text-[12px] font-semibold text-ink-2 hover:text-ink">
          Show all {proofs.length} clips
        </summary>
        {proofs.slice(2)}
      </details>
    </>
  )
}

const PortfolioPublishRow: FC<{ publish: PortfolioPublish; current: boolean; below: boolean }> = ({
  publish,
  current,
  below,
}) => (
  <li className={current ? 'record-row record-row-current' : 'record-row'}>
    <details open={current}>
      <summary className="cursor-pointer list-none">
        <span className="flex items-baseline justify-between gap-2 text-[14px] font-semibold text-ink">
          <span>{formatSealDateTime(publish.at)}</span>
          {current ? <span className="text-[11.5px] font-medium text-ink-3">Current</span> : null}
        </span>
        <span className="mt-px block text-[12.5px] text-ink-2">{publish.label}</span>
      </summary>
      <dl className="mt-2 border-t border-rule pt-1.5 text-[12.5px]">
        {publish.versionUid ? <Attestation label="Version" uid={publish.versionUid} /> : null}
        {publish.sharesVersion && below ? (
          <p className="py-1 text-[12px] text-ink-3">Same Version as the row below, updated by new property attestations.</p>
        ) : null}
        {publish.properties.map((p) => (
          <Attestation key={p.attestationUid} label={p.property} uid={p.attestationUid} />
        ))}
        {publish.coverTx ? <StoredFile label="Cover" tx={publish.coverTx} /> : null}
        {publish.logoTx ? <StoredFile label="Logo" tx={publish.logoTx} /> : null}
      </dl>
      {publish.sections.map((section) => (
        <div key={section.seedUid} className="mt-2">
          <div className="text-[12px] font-semibold text-ink-2">
            {section.name ?? 'A removed section'} <span className="font-normal text-ink-3">section</span>
          </div>
          <dl className="text-[12.5px]">
            {section.properties.map((p) => (
              <Attestation key={p.attestationUid} label={p.property} uid={p.attestationUid} />
            ))}
            <AddedClips clips={section.addedClips} />
          </dl>
        </div>
      ))}
      {publish.editedClips.map((clip) => (
        <div key={clip.seedUid} className="mt-2">
          <div className="text-[12px] font-semibold text-ink-2">
            {clip.title || 'A clip'} <span className="font-normal text-ink-3">clip</span>
          </div>
          <dl className="text-[12.5px]">
            {clip.properties.map((p) => (
              <Attestation key={p.attestationUid} label={p.property} uid={p.attestationUid} />
            ))}
          </dl>
        </div>
      ))}
    </details>
  </li>
)

/**
 * A portfolio's record (0277): the post panel's head, then one row per Publish of the portfolio and
 * its sections. No version pages: an earlier portfolio is not read yet.
 */
export const PortfolioRecordPanel: FC<PortfolioRecordPanelProps> = ({
  portfolio,
  history = [],
  earlierVersionsShown = true,
}) => {
  const first = history[history.length - 1]
  const rows = earlierVersionsShown ? history : history.slice(0, 1)
  const changes = portfolioChangesSinceFirst(history)
  return (
    <div id="record-panel" popover="auto" role="dialog" aria-labelledby="record-panel-title" className="record-panel">
      <div className="flex items-center justify-between gap-4">
        <h2
          id="record-panel-title"
          className="flex items-center gap-2 text-[15px] font-bold leading-none tracking-[-0.01em] text-ink"
        >
          <Seal size={15} />
          Published
        </h2>
        <button
          type="button"
          className="shrink-0 bg-transparent p-0 text-[13.5px] font-semibold text-ink-2 hover:text-ink"
          popoverTarget="record-panel"
          popoverTargetAction="hide"
        >
          Close
        </button>
      </div>

      <dl className="mt-6 text-[12.5px]">
        <div className="record-proof">
          <dt className="text-ink-3">Published</dt>
          <dd className="text-ink">{formatSealDateTime(first?.at ?? portfolio.timeCreated)}</dd>
        </div>
        <Attestation label="Seed" uid={portfolio.seedUid} />
        {portfolio.attester ? (
          <Proof label="Signed by" value={portfolio.attester} href={explorerAddressUrl(portfolio.attester)} seal />
        ) : null}
        <div className="record-proof">
          <dt className="text-ink-3">Network</dt>
          <dd className="text-ink">{getChainProfile().name}</dd>
        </div>
      </dl>

      {history.length > 0 ? (
        <>
          <SectionLabel>History</SectionLabel>
          <ol className="record-timeline m-0 list-none p-0">
            {rows.map((publish, i) => (
              <PortfolioPublishRow key={`${publish.at}-${i}`} publish={publish} current={i === 0} below={i < rows.length - 1} />
            ))}
            {!earlierVersionsShown && changes > 0 && first ? (
              <li className="record-row">
                <div className="text-[14px] font-semibold text-ink">Earlier versions</div>
                <p className="m-0 mt-px text-[12.5px] text-ink-2">
                  Changed {changes} {changes === 1 ? 'time' : 'times'} since {formatSealDate(first.at)}. Those versions
                  are not shown on this site. Their attestations stay public.
                </p>
              </li>
            ) : null}
          </ol>
        </>
      ) : null}
    </div>
  )
}

export default RecordPanel
