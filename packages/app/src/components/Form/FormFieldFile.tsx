import { FC, useState } from 'react'
import type { ItemProperty } from '@seedprotocol/sdk'
import { FieldInputProps } from 'react-final-form'
import { useFileDropField } from '~/hooks/useFileDropField'
import { PORTFOLIO_FILE_MAX_BYTES, fileCapLabel } from '~/helpers/portfolioWork'
import { cn } from '~/lib/utils'
import { buttonVariants } from '~/components/ui/button'

type FileUploadProps = {
  itemProperty?: ItemProperty<any> | null
  input: FieldInputProps<any, HTMLElement>
  /** The file input's `accept`, e.g. `application/pdf` or `audio/*`. */
  accept: string
  /** What the field takes, for the refusal: *a PDF*, *an audio file*. */
  acceptLabel: string
  /** The button when the property holds no file yet: *Drop a PDF…*. */
  emptyLabel?: string
  maxBytes?: number
  onFile: (file: File) => void | Promise<void>
}

function matchesAccept(file: File, accept: string): boolean {
  const type = file.type.toLowerCase()
  const name = file.name.toLowerCase()
  return accept.split(',').some((raw) => {
    const rule = raw.trim().toLowerCase()
    if (!rule) return false
    if (rule.startsWith('.')) return name.endsWith(rule)
    if (rule.endsWith('/*')) return type.startsWith(rule.slice(0, -1))
    return type === rule
  })
}

/**
 * The kept file's name. Not `value`, which is the file's contents in SDK 0.7.4 and a `blob:` URL in
 * 0.7.5: the stored file is `<localId>-<name>`, under `refResolvedValue` or `localStoragePath`.
 */
function keptFileName(property: unknown): string {
  const p = property as { refResolvedValue?: unknown; localStoragePath?: unknown } | null | undefined
  for (const raw of [p?.refResolvedValue, p?.localStoragePath]) {
    if (typeof raw !== 'string' || !raw.trim()) continue
    const base = raw.split('/').filter(Boolean).pop() ?? ''
    const name = base.replace(/^[A-Za-z0-9]{10}-/, '')
    if (name) return name
  }
  return ''
}

/**
 * A File property (a clip's PDF or audio): the kept file's name, *Replace*, and a drop target.
 * Refuses other types and anything over the cap with a sentence naming the limit (0205).
 * `FormFieldImage` stays image-only.
 */
export const FormFieldFile: FC<FileUploadProps> = ({
  itemProperty,
  input,
  accept,
  acceptLabel,
  emptyLabel = 'Choose a file',
  maxBytes = PORTFOLIO_FILE_MAX_BYTES,
  onFile,
}) => {
  const [picked, setPicked] = useState<string | null>(null)
  const { dragOver, error, dropProps, inputProps, open } = useFileDropField({
    refuse: (file) => {
      if (!matchesAccept(file, accept)) return `Choose ${acceptLabel}.`
      if (file.size > maxBytes) return `This file is over ${fileCapLabel(maxBytes)}, the largest a clip can keep for now.`
      return null
    },
    onFile: (file) => {
      setPicked(file.name)
      input.onChange(file.name)
      void onFile(file)
    },
    seedLocalId: itemProperty?.seedLocalId,
  })

  const hasFile = picked != null || itemProperty?.value != null
  const name = picked ?? (keptFileName(itemProperty) || (hasFile ? 'File kept' : ''))
  const fileInputId = `${input.name}-file`

  return (
    <div
      className={cn('rounded-[6px] border border-dashed border-line px-3 py-2.5', dragOver && 'border-ink-2 bg-wash')}
      {...dropProps}
    >
      <input id={fileInputId} accept={accept} {...inputProps} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {name ? <span className="min-w-0 flex-1 truncate text-[13px] text-ink-2">{name}</span> : null}
        <button
          type="button"
          onClick={open}
          className={buttonVariants({ variant: 'outline', size: 'chip' })}
        >
          {name ? 'Replace' : emptyLabel}
        </button>
      </div>
      <p className="mt-1.5 mb-0 text-[12px] text-ink-3">Or drop it here. Up to {fileCapLabel(maxBytes)}.</p>
      {error ? (
        <p className="mt-1.5 mb-0 text-[12.5px] text-ink-2" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export default FormFieldFile
