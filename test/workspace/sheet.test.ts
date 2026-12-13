import assert from 'node:assert/strict'
import test from 'node:test'
import type { FigureSpec as Document } from '../../src/types.js'
import { clipboardField, parseClipboard, recordSheet, tableSheet } from '../../src/workspace/sheet.js'
import { compileFigure } from '../../src/compile.js'

const start = { row: 0, col: 0 }
test('clipboard round trips quoted multiline cells, tabs and empty cells', () => {
  const values = ['A', '한글\n두 줄', 'a"b', 'c\td', '']
  assert.deepEqual(parseClipboard(values.map(clipboardField).join('\t') + '\r\n'), [values])
})
test('pasting a block preserves record types, extends rows and rejects invalid numbers atomically', () => {
  const doc: Document = {
    figureVersion: 1,
    data: [{ name: 'rows', values: [{ category: '01', amount: 10, active: true }] }],
  }
  const sheet = recordSheet(doc, ['data', 0, 'values'])!
  const changes = sheet.write(start, [
    ['02', '1,250', 'false'],
    ['03', '-1.5', 'true'],
  ])
  assert.deepEqual(changes[0][1], [
    { category: '02', amount: 1250, active: false },
    { category: '03', amount: -1.5, active: true },
  ])
  assert.throws(
    () =>
      sheet.write(start, [
        ['A', '25'],
        ['B', 'wrong'],
      ]),
    /B2/,
  )
  assert.equal(sheet.rows[0][0]?.value, '01')
})
test('merged and fraction cells map to the original JSON without losing formatting', () => {
  const doc: Document = {
    figureVersion: 1,
    page: { width: 300, height: 120 },
    marks: [
      {
        type: 'table',
        x: 0,
        y: 0,
        width: 270,
        rows: [
          {
            cells: [
              { rowSpan: 2, text: 'A' },
              { text: 'B', colSpan: 2 },
            ],
          },
          { cells: [{ text: 10, fill: '#fff' }, { fraction: [1, 2] }] },
        ],
      },
    ],
  }
  const sheet = tableSheet(doc, ['marks', 0])!
  assert.equal(sheet.rows[1][0], undefined)
  assert.throws(() => sheet.write({ row: 1, col: 0 }, [['bad']]), /A2/)
  const changes = sheet.write({ row: 1, col: 1 }, [['0', '3/4']])
  assert.deepEqual(changes[0][1], [
    {
      cells: [
        { rowSpan: 2, text: 'A' },
        { text: 'B', colSpan: 2 },
      ],
    },
    { cells: [{ text: 0, fill: '#fff' }, { fraction: ['3', '4'] }] },
  ])
  const mark = doc.marks![0]
  assert.ok(mark.type === 'table' && mark.rows)
  mark.rows = changes[0][1] as typeof mark.rows
  compileFigure(doc)
})
test('regional data paste preserves leading zeroes and enables classified values', () => {
  const doc: Document = {
    figureVersion: 1,
    page: { width: 400, height: 180 },
    marks: [
      {
        type: 'worldMap',
        x: 0,
        y: 0,
        width: 400,
        height: 180,
        centralMeridian: 0,
        scale: 1,
        equator: 90,
        classes: { breaks: [10], colors: ['white', 'gray'] },
        countries: [{ id: '410', fill: 'red' }],
      },
    ],
  }
  const sheet = recordSheet(doc, ['marks', 0, 'countries'], 'regions')!
  const changes = sheet.write(start, [
    ['076', '0'],
    ['410', '20'],
  ])
  assert.deepEqual(changes[0][1], [
    { id: '076', value: 0 },
    { id: '410', value: 20 },
  ])
  const mark = doc.marks![0]
  assert.ok(mark.type === 'worldMap')
  mark.countries = changes[0][1] as typeof mark.countries
  compileFigure(doc)
})
