import { expect, test } from 'bun:test'
import {
  publishUploadGate,
  uploadConfirmSentence,
  uploadTooLargeSentence,
  type UploadEstimate,
} from './publishCost'

const MB = 1024 * 1024

function upload(over: Partial<UploadEstimate>): UploadEstimate {
  return {
    uploadCount: 1,
    uploadBytes: 40 * MB,
    largestUploadBytes: 40 * MB,
    uploadSeconds: 67,
    uplinkBitsPerSecond: 5_000_000,
    memory: { peakBytes: 280 * MB, risk: 'unknown' },
    maxUploadBytes: 100 * MB,
    confirmUploadAboveBytes: 25 * MB,
    tooLarge: false,
    requiresConfirm: false,
    ...over,
  }
}

test('no estimate and a small upload ask nothing', () => {
  expect(publishUploadGate(undefined)).toBe('none')
  expect(publishUploadGate(upload({}))).toBe('none')
})

test('a large upload asks, and one over the limit stops', () => {
  expect(publishUploadGate(upload({ requiresConfirm: true }))).toBe('confirm')
  expect(publishUploadGate(upload({ requiresConfirm: true, tooLarge: true }))).toBe('too_large')
})

test('a sum of separate publishes over the limit asks instead of stopping', () => {
  expect(publishUploadGate(upload({ tooLarge: true }), true)).toBe('confirm')
})

test('the sentences name the size, the time and the limit', () => {
  expect(uploadConfirmSentence(upload({}))).toBe(
    'This Publish uploads 40 MB, about 67 seconds at 5 Mbit/s. This page may be slow while it runs.',
  )
  expect(uploadConfirmSentence(upload({ uploadSeconds: 180 }))).toContain('about 3 minutes')
  expect(uploadTooLargeSentence(upload({ uploadBytes: 120 * MB }))).toBe(
    'This Publish would upload 120 MB. One Publish can upload up to 100 MB, so remove or shrink some files and try again.',
  )
})
