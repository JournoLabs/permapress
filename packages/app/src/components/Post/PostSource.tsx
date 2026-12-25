import { postOriginalUrl } from '@permapress/imprint'
import type { FC } from 'react'

/** Where an imported post came from. An address that isn't http(s) is shown but never linked. */
const PostSource: FC<{ importUrl: unknown }> = ({ importUrl }) => {
  if (typeof importUrl !== 'string' || !importUrl.trim()) return null
  const href = postOriginalUrl({ importUrl })
  return (
    <p className="mb-8 text-[12.5px] text-ink-3">
      Source{' '}
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="font-mono text-ink underline-offset-4 hover:underline"
        >
          {href}
        </a>
      ) : (
        <span className="font-mono text-ink">{importUrl}</span>
      )}
    </p>
  )
}

export default PostSource
