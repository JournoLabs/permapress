import type { FC } from 'react'
import type { ResolvePreviewState } from '~/hooks/useSampleGuest'

/** A file row's Preview under the map: the resolved media, or why it couldn't be fetched (0116). */
const ResolvePreviewPanel: FC<{ preview: ResolvePreviewState; onMediaError: () => void }> = ({
  preview,
  onMediaError,
}) => (
  <div className="mt-4 border-t border-rule pt-3.5">
    <p className="text-[12.5px] text-ink-3">
      From the sample item{' '}
      <span className="font-mono tracking-tight text-ink-2">{preview.url}</span>
    </p>
    {preview.status === 'loading' ? (
      <p className="mt-2 text-[12.5px] text-ink-3">Fetching…</p>
    ) : null}
    {preview.status === 'error' ? (
      <p className="mt-2 text-[12.5px] text-ink-3">{preview.error}</p>
    ) : null}
    {preview.kind === 'file' && preview.mediaProxyUrl ? (
      <div className="mt-3">
        {preview.contentType?.startsWith('image/') ? (
          <img
            src={preview.mediaProxyUrl}
            onError={onMediaError}
            alt=""
            className="max-h-80 max-w-full"
            style={{ borderRadius: 16 }}
          />
        ) : null}
        {preview.contentType?.startsWith('audio/') ? (
          <div>
            <audio
              controls
              src={preview.mediaProxyUrl}
              onError={onMediaError}
              className="w-full max-w-xl"
            />
            <p className="mt-1.5 font-mono text-[12.5px] text-ink-3">
              {preview.contentType}
              {typeof preview.durationSec === 'number'
                ? ` · ${Math.round(preview.durationSec)}s`
                : ''}
            </p>
          </div>
        ) : null}
        {preview.contentType?.startsWith('video/') ? (
          <video
            controls
            src={preview.mediaProxyUrl}
            onError={onMediaError}
            className="max-h-80 max-w-full"
            style={{ borderRadius: 16 }}
          />
        ) : null}
      </div>
    ) : null}
  </div>
)

export default ResolvePreviewPanel
