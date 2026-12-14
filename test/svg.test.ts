import assert from 'node:assert/strict'
import { test } from 'node:test'
import { el, fmt, polyline, svgDocument } from '../src/lib/svg.ts'

test('numbers are rounded to two decimals without trailing zeros', () => {
  assert.equal(fmt(1.23456), '1.23')
  assert.equal(fmt(2.5), '2.5')
  assert.equal(fmt(3.0001), '3')
  assert.equal(fmt(-0.001), '0')
})

test('attributes keep their order and are escaped', () => {
  assert.equal(
    el('text', { x: 1.006, fill: '#fff', 'data-note': 'a<b & "c"' }),
    '<text x="1.01" fill="#fff" data-note="a&lt;b &amp; &quot;c&quot;"/>',
  )
})

test('undefined attributes are left out and children are nested', () => {
  assert.equal(el('g', { opacity: undefined }, ['<a/>', '<b/>']), '<g><a/><b/></g>')
})

test('polylines become compact path data', () => {
  assert.equal(
    polyline([
      [0, 0],
      [10.5, 2.25],
      [20, 4],
    ]),
    'M0 0L10.5 2.25L20 4',
  )
})

test('documents declare their size and view box', () => {
  const doc = svgDocument(1200, 630, ['<rect/>'])
  assert.match(
    doc,
    /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="1200" height="630" viewBox="0 0 1200 630">/,
  )
  assert.ok(doc.endsWith('</svg>\n'))
})
