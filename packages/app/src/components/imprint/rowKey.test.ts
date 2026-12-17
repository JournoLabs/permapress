import { describe, expect, test } from 'bun:test'
import { rowKeyActivates } from './rowKey'

const row = {} as EventTarget
const menuItem = {} as EventTarget

describe('rowKeyActivates', () => {
  test('Enter and Space on the row open it', () => {
    expect(rowKeyActivates({ key: 'Enter', target: row, currentTarget: row })).toBe(true)
    expect(rowKeyActivates({ key: ' ', target: row, currentTarget: row })).toBe(true)
  })

  test('other keys on the row do nothing', () => {
    expect(rowKeyActivates({ key: 'a', target: row, currentTarget: row })).toBe(false)
  })

  test("Enter or Space in the row's own menu leaves the row alone", () => {
    expect(rowKeyActivates({ key: 'Enter', target: menuItem, currentTarget: row })).toBe(false)
    expect(rowKeyActivates({ key: ' ', target: menuItem, currentTarget: row })).toBe(false)
  })
})
