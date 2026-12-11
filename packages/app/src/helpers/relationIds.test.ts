// G02-08: app reads of a relation value go through Seed's normalizeRelationPropertyValue, plus the
// comma split old devices' `String(array)` rows still need.
import { describe, expect, test } from 'bun:test'
import { relationIds } from './relationIds'

const UID = `0x${'ab'.repeat(32)}`
const UID2 = `0x${'cd'.repeat(32)}`
const LOCAL = 'k3Jx9QpL2a'
const LOCAL2 = 'Zt8wE4rYu1'

describe('relationIds', () => {
  test('a uid', () => {
    expect(relationIds(UID)).toEqual([UID])
    expect(relationIds(` ${UID} `)).toEqual([UID])
    expect(relationIds({ seedUid: UID })).toEqual([UID])
  })

  test('a local id', () => {
    expect(relationIds(LOCAL)).toEqual([LOCAL])
    expect(relationIds({ seedLocalId: LOCAL })).toEqual([LOCAL])
  })

  test('a ref with both ids gives the local id, as Seed does', () => {
    expect(relationIds({ seedLocalId: LOCAL, seedUid: UID })).toEqual([LOCAL])
    expect(relationIds({ seedLocalId: ' ', seedUid: UID })).toEqual([UID])
  })

  test('arrays and JSON strings', () => {
    expect(relationIds([UID, LOCAL])).toEqual([UID, LOCAL])
    expect(relationIds(JSON.stringify([UID, LOCAL]))).toEqual([UID, LOCAL])
    expect(relationIds([{ seedUid: UID }, JSON.stringify({ seedLocalId: LOCAL })])).toEqual([UID, LOCAL])
    expect(relationIds(JSON.stringify([[UID], LOCAL]))).toEqual([UID, LOCAL])
  })

  test('a comma list', () => {
    expect(relationIds(`${UID},${LOCAL}`)).toEqual([UID, LOCAL])
    expect(relationIds(` ${LOCAL} , ${LOCAL2},,${UID2} `)).toEqual([LOCAL, LOCAL2, UID2])
    expect(relationIds([`${UID},${LOCAL}`])).toEqual([UID, LOCAL])
  })

  test('duplicates and order are kept', () => {
    expect(relationIds([LOCAL2, LOCAL, LOCAL2])).toEqual([LOCAL2, LOCAL, LOCAL2])
  })

  test('empty values give no ids', () => {
    for (const value of [undefined, null, '', '  ', '[]', ',', ' , ', [], [''], {}, { seedUid: '' }, 42]) {
      expect(relationIds(value)).toEqual([])
    }
  })

  test('JSON that does not parse falls back to the comma split', () => {
    expect(relationIds(`[${LOCAL}`)).toEqual([`[${LOCAL}`])
  })
})
