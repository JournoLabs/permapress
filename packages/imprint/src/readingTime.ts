import { stripHtml } from './stripHtml'

const WPM = 220

export function readingTimeMinutes(htmlOrText: string): number {
  const text = stripHtml(htmlOrText)
  const words = text.split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / WPM))
}

export function readingTimeLabel(htmlOrText: string): string {
  const m = readingTimeMinutes(htmlOrText)
  return `${m} min read`
}
