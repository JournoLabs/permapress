import { stripHtml } from './stripHtml'

const WPM = 220

export function readingTimeMinutes(htmlOrText: string): number {
  const text = stripHtml(htmlOrText)
  return minutesFor(text.split(/\s+/).filter(Boolean).length)
}

function minutesFor(words: number): number {
  return Math.max(1, Math.round(words / WPM))
}

export function readingTimeLabel(htmlOrText: string): string {
  return label(readingTimeMinutes(htmlOrText))
}

/** The label for a sealed word count (0243). */
export function wordCountLabel(words: number): string {
  return label(minutesFor(words))
}

function label(minutes: number): string {
  return `${minutes} min read`
}
