import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PointIndex, simplify } from '../src/lib/geometry.ts'
import type { Point } from '../src/lib/svg.ts'

test('the point index answers proximity queries', () => {
  const index = new PointIndex(10, 100)
  index.add([50, 50])
  assert.ok(index.near(55, 50, 6))
  assert.ok(!index.near(57, 50, 6))
  assert.ok(!index.near(5, 5, 6))
})

test('simplifying drops points that barely change the shape', () => {
  const line: Point[] = [
    [0, 0],
    [1, 0.01],
    [2, -0.01],
    [3, 0],
    [3, 5],
  ]
  assert.deepEqual(simplify(line, 0.1), [
    [0, 0],
    [3, 0],
    [3, 5],
  ])
  assert.deepEqual(simplify(line, 0), line)
})
