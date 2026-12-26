// The pending-change count decides whether Publish shows: how values compare by property kind, and
// what each row is compared with (its last published value, the baseline, or nothing).
import { expect, test } from 'bun:test'
import {
  countPendingPublishValueChanges,
  normalizeMetadataValueForCompare,
  pendingPublishValueChangeNames,
  publishPendingPropertyValuesDiffer as differ,
} from './publishPendingPropertyValuesDiffer'

const row = (propertyName: string, currentValue: string | null, previousPublishedValue: string | null = null) => ({
  propertyName,
  currentValue,
  previousPublishedValue,
})

test('title and summary compare as text: JSON layers, line endings and composed characters', () => {
  for (const name of ['title', 'summary']) {
    expect(differ('"\\"Harbour\\""', 'Harbour', name)).toBe(false)
    expect(differ('One\r\ntwo\rthree', 'One\ntwo\nthree', name)).toBe(false)
    expect(differ('Cafe\u0301', 'Caf\u00e9', name)).toBe(false)
    expect(differ('Harbour', 'Harbor', name)).toBe(true)
  }
})

test('any other property unwraps JSON but keeps its line endings', () => {
  expect(differ('"the-harbour"', 'the-harbour', 'slug')).toBe(false)
  expect(differ('{ "a": 1 }', '{"a":1}', 'layout')).toBe(false)
  expect(differ('a\r\nb', 'a\nb', 'note')).toBe(true)
  expect(differ('the-harbour', 'the-harbor')).toBe(true)
})

test('an image compares by what it points at, whether stored as an id or an object', () => {
  const tx = 'k'.repeat(43)
  for (const name of ['featureImage', 'avatarImage', 'logo', 'coverImage']) {
    expect(differ(JSON.stringify({ storageTransactionId: tx }), tx, name)).toBe(false)
    expect(differ(JSON.stringify({ url: 'https://example.com/a.png' }), 'https://example.com/a.png', name)).toBe(false)
    expect(differ('https://example.com/a.png', 'https://example.com/b.png', name)).toBe(true)
  }
})

test('id lists: people compare as a set, portfolio lists in order', () => {
  expect(differ('["a","b"]', '["b","a","a"]', 'authors')).toBe(false)
  expect(differ('["a","b"]', '["b","a"]', 'clips')).toBe(true)
})

test('missing, blank and empty values are the same for every kind', () => {
  for (const name of ['title', 'slug', 'featureImage', 'authors', 'clips']) {
    expect(normalizeMetadataValueForCompare(null, name)).toBe('')
    expect(normalizeMetadataValueForCompare('  ', name)).toBe('')
  }
  expect(normalizeMetadataValueForCompare('[]', 'authors')).toBe('')
  expect(normalizeMetadataValueForCompare('""', 'title')).toBe('')
})

test('a row with a published value is compared with it, not with the baseline', () => {
  const rows = [row('title', 'New', 'Old'), row('slug', '"same"', 'same')]
  expect(pendingPublishValueChangeNames(rows, { title: 'New', slug: 'other' })).toEqual(['title'])
})

test('a row with no published value is compared with the baseline', () => {
  const baseline = { title: 'Harbour', slug: 'harbour', summary: '' }
  const rows = [row('title', '"Harbour"'), row('slug', 'harbour-2'), row('summary', null)]
  expect(pendingPublishValueChangeNames(rows, baseline)).toEqual(['slug'])
  // Emptying a field the baseline holds is a change.
  expect(pendingPublishValueChangeNames([row('title', '')], baseline)).toEqual(['title'])
})

test('a row in neither counts when it holds a value', () => {
  const rows = [row('title', 'Harbour'), row('summary', ''), row('authors', '[]')]
  expect(pendingPublishValueChangeNames(rows)).toEqual(['title'])
  expect(pendingPublishValueChangeNames(rows, { slug: 'x' })).toEqual(['title'])
  // A name every object inherits is not in the baseline.
  expect(pendingPublishValueChangeNames([row('constructor', 'x')], {})).toEqual(['constructor'])
  expect(countPendingPublishValueChanges(rows)).toBe(1)
  expect(countPendingPublishValueChanges([])).toBe(0)
})
