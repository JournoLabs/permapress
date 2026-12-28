/**
 * docs/imprint/decisions/README.md has one row for each decision record. .gitattributes merges the
 * register by keeping both sides' lines, so two branches that add a record don't conflict; this is
 * what catches a number taken twice, a missing row and a row kept twice.
 */
import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = join(import.meta.dir, '../docs/imprint/decisions')

/** What is wrong with a register, given the folder's file names and the README's text. */
function registerProblems(files: string[], readme: string): string[] {
  const problems: string[] = []

  const records = new Map<string, string[]>()
  for (const file of files) {
    const number = /^(\d{4})-.*\.md$/.exec(file)?.[1]
    if (number) records.set(number, [...(records.get(number) ?? []), file])
  }
  const rows = new Map<string, string[]>()
  for (const line of readme.split('\n')) {
    const number = /^\|\s*(\d{4})\s*\|/.exec(line)?.[1]
    if (number) rows.set(number, [...(rows.get(number) ?? []), line])
  }

  for (const [number, names] of records) {
    if (names.length > 1) problems.push(`${number} is the number of ${names.length} records: ${names.join(', ')}`)
    for (const name of names) {
      if (!rows.get(number)?.some((row) => row.includes(`](./${name})`))) problems.push(`${name} has no row`)
    }
  }
  for (const [number, lines] of rows) {
    if (lines.length > 1) problems.push(`${number} has ${lines.length} rows`)
  }
  return problems
}

const row = (file: string) => `| ${file.slice(0, 4)} | [A title](./${file}). Why. | Accepted | Review |`

test('a record with one row, and a row with no file of its own, are fine', () => {
  const readme = ['| # | Decision |', '| --- | --- |', '| 0001 | Settled by its row | Accepted | S01 |', row('0002-b.md')].join('\n')
  expect(registerProblems(['0002-b.md', 'README.md', 'TEMPLATE.md'], readme)).toEqual([])
})

test('a number two records took is a problem', () => {
  const files = ['0002-b.md', '0002-c.md']
  expect(registerProblems(files, files.map(row).join('\n'))).toEqual([
    '0002 is the number of 2 records: 0002-b.md, 0002-c.md',
    '0002 has 2 rows',
  ])
})

test('a record no row links is a problem, even when another row names it', () => {
  expect(registerProblems(['0002-b.md', '0003-c.md'], `${row('0002-b.md')} See [0003](./0003-c.md).`)).toEqual([
    '0003-c.md has no row',
  ])
})

test('a row a merge kept twice is a problem', () => {
  const edited = row('0002-b.md').replace('Accepted', 'Accepted; clause superseded')
  expect(registerProblems(['0002-b.md'], [row('0002-b.md'), edited].join('\n'))).toEqual(['0002 has 2 rows'])
})

test('the register has one row for each decision record', () => {
  expect(registerProblems(readdirSync(dir), readFileSync(join(dir, 'README.md'), 'utf8'))).toEqual([])
})
