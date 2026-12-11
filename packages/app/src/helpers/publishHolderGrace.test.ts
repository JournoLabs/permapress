import { describe, expect, test } from 'bun:test'
import type { PublishLockHolder } from '@seedprotocol/publish'
import { createHolderGrace } from './publishHolderGrace'

/** A grace with timers the test fires by hand, and the seeds it asked to read again. */
function setup() {
  const timers = new Map<number, () => void>()
  let nextTimer = 0
  const rereads: string[] = []
  const grace = createHolderGrace({
    reread: (id) => rereads.push(id),
    onChange: () => {},
    setTimer: (run) => {
      timers.set(++nextTimer, run)
      return nextTimer
    },
    clearTimer: (timer) => timers.delete(timer as number),
  })
  const fireAll = () => {
    const due = [...timers.values()]
    timers.clear()
    for (const run of due) run()
  }
  const shown = (id: string): PublishLockHolder | undefined => grace.shown().get(id)
  return { grace, timers, rereads, fireAll, shown }
}

describe('a publish’s holder on the card (0304)', () => {
  test('a read other than none is shown at once', () => {
    const { grace, shown } = setup()
    grace.read('a', 'other-tab')
    expect(shown('a')).toBe('other-tab')
    grace.read('a', 'here')
    expect(shown('a')).toBe('here')
  })

  test('a brief none keeps the last holder, and a handover replaces it', () => {
    const { grace, timers, rereads, shown } = setup()
    grace.read('a', 'other-tab')
    grace.read('a', 'none')
    expect(shown('a')).toBe('other-tab')
    expect(timers.size).toBe(1)
    grace.read('a', 'here')
    expect(shown('a')).toBe('here')
    expect(timers.size).toBe(0)
    expect(rereads).toEqual([])
  })

  test('a none first seen has no holder, so counts as this tab’s', () => {
    const { grace, shown } = setup()
    grace.read('a', 'none')
    expect(shown('a')).toBeUndefined()
  })

  test('one timer per seed, however many nones arrive', () => {
    const { grace, timers } = setup()
    grace.read('a', 'none')
    grace.read('a', 'none')
    grace.read('b', 'none')
    expect(timers.size).toBe(2)
  })

  test('when the grace ends it reads once more, and a none that stays is shown', () => {
    const { grace, rereads, fireAll, shown } = setup()
    grace.read('a', 'other-tab')
    grace.read('a', 'none')
    fireAll()
    expect(rereads).toEqual(['a'])
    expect(shown('a')).toBe('other-tab')
    grace.read('a', 'none')
    expect(shown('a')).toBe('none')
  })

  test('a holder after a settled none starts a fresh grace on the next none', () => {
    const { grace, timers, fireAll, shown } = setup()
    grace.read('a', 'none')
    fireAll()
    grace.read('a', 'none')
    grace.read('a', 'other-tab')
    grace.read('a', 'none')
    expect(shown('a')).toBe('other-tab')
    expect(timers.size).toBe(1)
  })

  test('a publish no longer in progress is forgotten with its timer', () => {
    const { grace, timers, shown } = setup()
    grace.read('a', 'other-tab')
    grace.read('b', 'none')
    grace.keep(new Set())
    expect(shown('a')).toBeUndefined()
    expect(timers.size).toBe(0)
  })
})
