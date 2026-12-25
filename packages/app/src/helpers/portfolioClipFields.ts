import { itemValue, portfolioStore, setItemValue } from '~/helpers/portfolioStore'
import { perfTime } from '~/helpers/perfProfile'
import { CLIP_TEXT_FIELDS, type ClipValues, type ClipWrite } from '~/services/addPortfolioWork/addPortfolioWorkRun'

/**
 * Writes what Add work read onto a clip: text fields first, then the image, the file and the
 * saved copy, each through `setItemValue`.
 */
export async function writePortfolioClip(clipId: string, fields: ClipWrite): Promise<void> {
  return perfTime('writePortfolioClip', () => writePortfolioClipUntimed(clipId, fields))
}

async function writePortfolioClipUntimed(clipId: string, fields: ClipWrite): Promise<void> {
  const clip = await portfolioStore.find('PortfolioClip', clipId)
  if (!clip) throw new Error('The clip is no longer on this device')
  for (const [name, value] of Object.entries(fields.text)) {
    if (value != null) await setItemValue(clip, name, value)
  }
  if (fields.image) await setItemValue(clip, 'image', fields.image)
  if (fields.file) await setItemValue(clip, 'file', fields.file)
  if (fields.copy) await setItemValue(clip, 'copy', fields.copy)
}

/** What Add work may overwrite, as stored now, so a run can tell an edit made while it was going. */
export async function readPortfolioClip(clipId: string): Promise<ClipValues> {
  const clip = await portfolioStore.find('PortfolioClip', clipId)
  if (!clip) throw new Error('The clip is no longer on this device')
  const stored = (name: string) => {
    const value = itemValue(clip, name)
    return typeof value === 'string' && value ? value : undefined
  }
  const text: ClipValues['text'] = {}
  for (const name of CLIP_TEXT_FIELDS) {
    const value = stored(name)
    if (value !== undefined) text[name] = value
  }
  return { text, image: stored('image'), file: stored('file'), copy: stored('copy') }
}
