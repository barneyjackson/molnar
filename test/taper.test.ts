import assert from 'node:assert/strict'
import { test } from 'node:test'
import { taperedStroke } from '../src/lib/taper.ts'
import type { Point } from '../src/lib/svg.ts'

const straight: Point[] = Array.from({ length: 101 }, (_, i) => [i, 50])

/** Thickness of the outline at x: the vertical extent of its points there. */
function thickness(outline: Point[], x: number): number {
  const ys = outline.filter(([px]) => Math.abs(px - x) < 0.5).map(([, y]) => y)
  return Math.max(...ys) - Math.min(...ys)
}

test('is full width in the middle and comes to a point at each end', () => {
  const outline = taperedStroke(straight, { width: 2, taper: 20 })
  assert.ok(Math.abs(thickness(outline, 50) - 2) < 1e-6)
  assert.ok(thickness(outline, 0) < 0.05)
  assert.ok(thickness(outline, 100) < 0.05)
  assert.ok(thickness(outline, 10) > 0.3 && thickness(outline, 10) < 1.7, 'eases in')
})

test('short lines taper over half their length', () => {
  const short = straight.slice(0, 11)
  const outline = taperedStroke(short, { width: 2, taper: 20 })
  assert.ok(thickness(outline, 5) > 1.5)
  assert.ok(thickness(outline, 0) < 0.05)
})

test('the outline follows the line on both sides', () => {
  const outline = taperedStroke(straight, { width: 2, taper: 20 })
  assert.equal(outline.length, straight.length * 2)
  assert.deepEqual(outline[50], [50, 49])
  assert.deepEqual(outline[outline.length - 1 - 50], [50, 51])
})
