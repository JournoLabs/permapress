import { Field, FieldInputProps, }                  from 'react-final-form'
import { FC, useCallback, useEffect, useRef, } from 'react'
import type { ItemProperty, } from '@seedprotocol/sdk'
import FormFieldImage                              from '~/components/Form/FormFieldImage'
import FormFieldFile                               from '~/components/Form/FormFieldFile'
import { usePublishPendingDiffContextOptional } from '~/contexts/PublishPendingDiffContext'
import { UnpublishedChangeDot } from '~/components/PublishProcess/UnpublishedChangeDot'
import { usePropertyWrite } from '~/hooks/usePropertyWrite'

type Props = {
  modelName: string
  propertyName: string
  seedLocalId: string
  seedUid?: string
  fieldName: string
  placeholder?: string
  label?: string
  inputType?: 'text' | 'date' | 'textarea' | 'select' | 'imageUpload' | 'fileUpload'
  /** For `fileUpload`: the input's `accept`, how the refusal names it, and the button with no file yet. */
  file?: { accept: string; acceptLabel: string; emptyLabel?: string }
  subtext?: string
  /** For `select`. */
  options?: ReadonlyArray<{ value: string; label: string }>
  /** Replaces the hairline field class, for a field drawn as something else (a section heading). */
  inputClassName?: string
  /** When there is no visible label. */
  ariaLabel?: string
  /** For `text`: fixed text drawn before and after the input, on the same hairline (0075). */
  affix?: { prefix?: string; suffix?: string }
  /** For `text`: rewrites what is typed before it is shown and saved. */
  normalize?: (raw: string) => string
  /** For `imageUpload`: after Remove has saved. */
  onImageRemoved?: () => void
}

/** How long typing pauses before a text field saves. */
const TEXT_SAVE_DELAY_MS = 300

const FormField: FC<Props> = ({
  modelName,
  propertyName,
  seedLocalId,
  seedUid,
  fieldName,
  placeholder = '',
  label,
  inputType = 'text',
  subtext,
  options,
  inputClassName,
  ariaLabel,
  file,
  affix,
  normalize,
  onImageRemoved,
},) => {
  const publishPendingCtx = usePublishPendingDiffContextOptional()

  /** The form's input for this field, so a refused save can put it back to the stored value. */
  const inputRef = useRef<FieldInputProps<any, HTMLElement> | null>(null)
  const pendingTextRef = useRef<string | null>(null)
  const textTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const {
    property: effectiveProperty,
    createdPropertyRef,
    write: persistValue,
    saveError,
  } = usePropertyWrite({
    modelName,
    propertyName,
    seedLocalId,
    seedUid,
    // The input follows the SDK's rollback unless newer typing is waiting to save.
    onRefused: (property, value) => {
      if (typeof value === 'string' && pendingTextRef.current == null) {
        const stored = property.value
        inputRef.current?.onChange(typeof stored === 'string' ? stored : '')
      }
    },
  })

  /**
   * Saves the text typed since the last save. Typing shows in the form's input at once and saves
   * when it pauses, on blur, or when the field goes, so a word is one write, not one per letter.
   * Seed's next release queues every save as a durable write; then each keystroke should also
   * `showValue` the text, so other views of the property follow the typing.
   */
  const flushText = useCallback(() => {
    if (textTimerRef.current) {
      clearTimeout(textTimerRef.current)
      textTimerRef.current = null
    }
    const value = pendingTextRef.current
    if (value == null) return
    pendingTextRef.current = null
    void persistValue(value)
  }, [persistValue])

  const flushTextRef = useRef(flushText)
  flushTextRef.current = flushText
  useEffect(() => () => flushTextRef.current(), [])

  const handleTextChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>, input: FieldInputProps<any, HTMLElement>,) => {
    const value = normalize ? normalize(e.target.value) : e.target.value
    input.onChange(value,)
    pendingTextRef.current = value
    if (textTimerRef.current) clearTimeout(textTimerRef.current)
    textTimerRef.current = setTimeout(flushText, TEXT_SAVE_DELAY_MS)
  }, [flushText, normalize])

  const handleSelectChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>, input: FieldInputProps<any, HTMLElement>,) => {
    input.onChange(e,)
    void persistValue(e.target.value)
  }, [persistValue])

  const handleImageFile = useCallback(async (_file: File, blobUrl: string) => {
    await persistValue(blobUrl)
  }, [persistValue])

  const handleFile = useCallback(async (picked: File) => {
    await persistValue(picked)
  }, [persistValue])

  const fieldClassName = inputClassName ?? 'imprint-field'
  // The upload fields' only input is their hidden file input, which has an id of its own.
  const isUpload = inputType === 'imageUpload' || inputType === 'fileUpload'
  const inputId = isUpload ? `${fieldName}-file` : fieldName

  return (
    <Field
      name={fieldName}
    >
      {
        ( { input, }, ) => {
          inputRef.current = input
          return (
          <div>
            {
              label && (
                <div
                  className={'mb-1.75 flex flex-row items-center gap-x-2'}
                >
                  <label htmlFor={inputId} className={'block text-[12.5px] font-semibold text-ink-3'}>
                    {label}
                  </label>
                  {publishPendingCtx && (
                    <UnpublishedChangeDot
                      pendingDiff={publishPendingCtx.pendingDiff}
                      pendingDiffLoading={publishPendingCtx.pendingDiffLoading}
                      propertyName={propertyName}
                    />
                  )}
                </div>
              )
            }

            <div>
              {
                inputType === 'textarea' && (
                  <textarea
                    id={fieldName}
                    rows={3}
                    className={fieldClassName}
                    {...input}
                    onChange={(e,) => handleTextChange(e, input,)}
                    onBlur={(e,) => {
                      flushText()
                      input.onBlur(e,)
                    }}
                    placeholder={placeholder || ''}
                  />
                )
              }
              {
                inputType === 'text' && affix && (
                  <div className={'imprint-address'}>
                    {affix.prefix ? <span className={'imprint-address__fixed'}>{affix.prefix}</span> : null}
                    <input
                      id={fieldName}
                      {...input}
                      type={'text'}
                      onChange={(e,) => handleTextChange(e, input,)}
                      onBlur={(e,) => {
                        flushText()
                        input.onBlur(e,)
                      }}
                      placeholder={placeholder || ''}
                      aria-label={ariaLabel}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    {affix.suffix ? <span className={'imprint-address__fixed'}>{affix.suffix}</span> : null}
                  </div>
                )
              }
              {
                ((inputType === 'text' && !affix) || inputType === 'date') && (
                  <input
                    id={fieldName}
                    className={fieldClassName}
                    {...input}
                    type={inputType === 'date' ? 'date' : 'text'}
                    onChange={(e,) => handleTextChange(e, input,)}
                    onBlur={(e,) => {
                      flushText()
                      input.onBlur(e,)
                    }}
                    placeholder={placeholder || ''}
                    aria-label={ariaLabel}
                    autoComplete="off"
                  />
                )
              }
              {
                inputType === 'select' && (
                  <select
                    id={fieldName}
                    className={fieldClassName}
                    {...input}
                    onChange={(e,) => handleSelectChange(e, input,)}
                    aria-label={ariaLabel}
                  >
                    {placeholder ? <option value="">{placeholder}</option> : null}
                    {(options ?? []).map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                )
              }
              {
                inputType === 'fileUpload' && file && (
                  <FormFieldFile
                    input={input}
                    itemProperty={(effectiveProperty ?? createdPropertyRef.current) as ItemProperty<any> | null}
                    accept={file.accept}
                    acceptLabel={file.acceptLabel}
                    emptyLabel={file.emptyLabel}
                    onFile={handleFile}
                  />
                )
              }
              {
                inputType === 'imageUpload' && (
                  <FormFieldImage
                    input={input}
                    itemProperty={(effectiveProperty ?? createdPropertyRef.current) as ItemProperty<any> | null}
                    onFile={handleImageFile}
                    onRemoved={onImageRemoved}
                  />
                )
              }
              {subtext ? (
                <p className={'mt-1.75 text-[12.5px] leading-[1.45] text-ink-3'}>{subtext}</p>
              ) : null}
            </div>
            {saveError ? (
              <p className="mt-1.5 mb-0 text-[12.5px] text-ink-2" role="alert">
                {saveError}
              </p>
            ) : null}
          </div>
          )
        }
      }
    </Field>
  )
}

export default FormField