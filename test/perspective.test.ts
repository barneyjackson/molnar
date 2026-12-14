import assert from 'node:assert/strict'
import { test } from 'node:test'
import { homography, perspective } from '../src/lib/perspective.ts'
import type { Point } from '../src/lib/svg.ts'

const close = (a: Point | undefined, b: Point) =>
  assert.ok(a && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6, `${a} is not ${b}`)

test('a homography maps each corner of one quad onto the other', () => {
  const from: Point[] = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ]
  const to: Point[] = [
    [-5, -2],
    [15, -2],
    [10, 10],
    [0, 10],
  ]
  const map = homography(from, to)
  from.forEach((p, i) => close(map(p), to[i] as Point))
})

test('the tilted plane projects to cover the canvas exactly', () => {
  const view = perspective(1200, 630, 0.6)
  const { x, y, width } = view.plane
  close(view.project([x, y]), [0, 0])
  close(view.project([x + width, y]), [1200, 0])
  close(view.project([0, 630]), [0, 630])
  close(view.project([1200, 630]), [1200, 630])
})

test('the far edge recedes: lines there are drawn finer', () => {
  const view = perspective(1200, 630, 0.6)
  const near = view.scale([600, 620])
  const far = view.scale([600, view.plane.y + 10])
  assert.ok(near > 0.9 && near < 1.3, `near scale ${near}`)
  assert.ok(far < near * 0.7, `far scale ${far}`)
})

test('no strength leaves the drawing flat', () => {
  const view = perspective(1200, 630, 0)
  close(view.project([300, 200]), [300, 200])
  assert.deepEqual(view.plane, { x: 0, y: 0, width: 1200, height: 630 })
})
