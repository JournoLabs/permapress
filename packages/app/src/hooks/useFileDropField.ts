import { ChangeEvent, DragEvent, useRef, useState } from 'react'
import { requestPublishPendingDiffRefresh } from '~/helpers/requestPublishPendingDiffRefresh'

type FileDropFieldOptions = {
  /** The sentence refusing a file the field won't take; null to take it. */
  refuse: (file: File) => string | null
  onFile: (file: File) => void
  /** The Seed whose pending diff a taken file changes. */
  seedLocalId?: string
}

const stop = (e: DragEvent): void => {
  e.preventDefault()
  e.stopPropagation()
}

/**
 * A file field taking a picked or dropped file: the hidden input, the drop target's handlers and
 * the refusal. FormFieldImage and FormFieldFile draw it (G10-15).
 */
export function useFileDropField({ refuse, onFile, seedLocalId }: FileDropFieldOptions) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const take = (file: File | undefined): void => {
    if (!file) return
    const refusal = refuse(file)
    if (refusal) {
      setError(refusal)
      return
    }
    setError(null)
    onFile(file)
    if (seedLocalId) requestPublishPendingDiffRefresh({ seedLocalId })
  }

  const dropProps = {
    onDragOver: (e: DragEvent) => {
      stop(e)
      setDragOver(true)
    },
    onDragLeave: (e: DragEvent) => {
      stop(e)
      setDragOver(false)
    },
    onDrop: (e: DragEvent) => {
      stop(e)
      setDragOver(false)
      take(e.dataTransfer.files?.[0])
    },
  }

  // The value is reset after each pick, so picking the same file again still changes.
  const inputProps = {
    ref: inputRef,
    type: 'file' as const,
    className: 'sr-only',
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      take(e.target.files?.[0] ?? undefined)
      e.target.value = ''
    },
  }

  const open = (): void => inputRef.current?.click()

  return { dragOver, error, setError, dropProps, inputProps, open }
}
