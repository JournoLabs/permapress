import { FC, useCallback, useEffect } from 'react'
import { ItemProperty } from '@seedprotocol/sdk'
import { Camera } from 'lucide-react'
import { SeedImage } from '@seedprotocol/react'
import { FieldInputProps } from 'react-final-form'
import { clearProperty } from '~/helpers/propertySave'
import { cn } from '~/lib/utils'
import { buttonVariants } from '~/components/ui/button'
import { logFilePropertyIfUnresolved } from '~/helpers/filePropertyDebugLog'
import { useFileDropField } from '~/hooks/useFileDropField'

const MAX_BYTES = 10 * 1024 * 1024

/** Change and Remove over the image. Remove is ink: nothing public changes until Publish (0214). */
const overlayButtonClass = buttonVariants({ variant: 'outline', size: 'chip' })

type ImageUploadProps = {
  itemProperty?: ItemProperty<any> | null
  input: FieldInputProps<any, HTMLElement>
  onFile: (file: File, blobUrl: string) => void | Promise<void>
}

function isDisplayableUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    (value.startsWith('data:') ||
      value.startsWith('blob:') ||
      value.startsWith('https:'))
  )
}

export const FormFieldImage: FC<ImageUploadProps> = ({
  itemProperty,
  input,
  onFile,
}) => {
  const { dragOver, error, setError, dropProps, inputProps, open } = useFileDropField({
    refuse: (file) => {
      if (!file.type.startsWith('image/')) return 'Choose an image file.'
      if (file.size > MAX_BYTES) return 'This file is larger than 10MB.'
      return null
    },
    onFile: (file) => {
      const prev = itemProperty?.value ?? input.value
      if (typeof prev === 'string' && prev.startsWith('blob:')) {
        URL.revokeObjectURL(prev)
      }
      const blobUrl = URL.createObjectURL(file)
      input.onChange(blobUrl)
      void onFile(file, blobUrl)
    },
    seedLocalId: itemProperty?.seedLocalId,
  })

  useEffect(() => {
    if (!itemProperty) return
    logFilePropertyIfUnresolved({
      where: 'FormFieldImage',
      kind: 'image',
      property: itemProperty,
      extra: {
        formValue: typeof input.value === 'string' ? input.value.slice(0, 120) : typeof input.value,
        itemPropertyValue: itemProperty.value,
        itemPropertyRefResolvedValue: itemProperty.refResolvedValue,
      },
    })
  }, [itemProperty, itemProperty?.value, input.value])

  /** Remove (0202): the field shows empty at once; a refused removal puts the image back. */
  const handleRemove = useCallback(async () => {
    if (!itemProperty) return
    setError(null)
    const prev = input.value
    input.onChange('')
    try {
      await clearProperty(itemProperty, itemProperty.seedLocalId)
    } catch (e) {
      console.warn(`Couldn’t remove ${itemProperty.propertyName}`, e)
      input.onChange(prev)
      setError('Couldn’t remove the image. Nothing changed.')
    }
  }, [input, itemProperty, setError])

  const displayValue = itemProperty?.value ?? input.value
  const hasDisplayableUrl = isDisplayableUrl(displayValue)
  const hasStoredImage = !!displayValue
  const isFilenameBased = hasStoredImage && !hasDisplayableUrl && !!itemProperty
  const verb = hasStoredImage ? 'Change' : 'Add'
  const canRemove = hasStoredImage && !!itemProperty
  const fileInputId = `${input.name}-file`

  return (
    <div>
      <input id={fileInputId} accept="image/*" {...inputProps} />
      <div
        className={cn(
          'relative min-h-40 overflow-hidden bg-wash',
          !hasStoredImage && 'border border-dashed border-line',
          dragOver && 'border-ink-2',
        )}
        {...dropProps}
      >
        {hasDisplayableUrl && (
          <img
            src={displayValue}
            className="absolute inset-0 h-full w-full object-cover"
            alt=""
          />
        )}
        {isFilenameBased && itemProperty && (
          <SeedImage
            key={String(itemProperty.value)}
            imageProperty={itemProperty}
            width={640}
            className="absolute inset-0 h-full w-full object-cover"
            alt=""
          />
        )}

        {!hasStoredImage ? (
          <div className="flex min-h-40 flex-col items-center justify-center px-6 py-10 text-center">
            <Camera className="h-10 w-10 text-ink-3" aria-hidden />
            <div className="mt-4 flex justify-center text-sm leading-6 text-ink-2">
              <button
                type="button"
                className="font-semibold text-ink underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                onClick={open}
              >
                Upload a file
              </button>
              <p className="pl-1">or drag and drop</p>
            </div>
            <p className="text-xs leading-5 text-ink-3">PNG, JPG, GIF or WebP up to 10MB</p>
          </div>
        ) : (
          <div className="absolute top-3 right-3 z-10 flex gap-2">
            <button type="button" className={overlayButtonClass} onClick={open}>
              {verb}
            </button>
            {canRemove ? (
              <button type="button" className={overlayButtonClass} onClick={() => void handleRemove()}>
                Remove
              </button>
            ) : null}
          </div>
        )}
      </div>
      {error ? (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export default FormFieldImage
