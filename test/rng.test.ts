import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRng } from '../src/lib/rng.ts'

const take = <T>(n: number, next: () => T): T[] => Array.from({ length: n }, next)

test('the same seed yields the same sequence', () => {
  const a = createRng('hello-world')
  const b = createRng('hello-world')
  assert.deepEqual(take(20, a.next), take(20, b.next))
})

test('different seeds yield different sequences', () => {
  assert.notDeepEqual(take(5, createRng('a').next), take(5, createRng('b').next))
})

test('values fall within [0, 1)', () => {
  const values = take(10_000, createRng('range').next)
  assert.ok(values.every((v) => v >= 0 && v < 1))
})

test('a fork does not depend on how much its parent has consumed', () => {
  const fresh = createRng('seed').fork('texture')
  const used = createRng('seed')
  take(100, used.next)
  assert.deepEqual(take(10, fresh.next), take(10, used.fork('texture').next))
})

test('forks with different labels are independent', () => {
  const rng = createRng('seed')
  assert.notDeepEqual(take(5, rng.fork('a').next), take(5, rng.fork('b').next))
})

test('int is inclusive and pick chooses from the list', () => {
  const rng = createRng('helpers')
  const ints = new Set(take(500, () => rng.int(1, 3)))
  assert.deepEqual([...ints].sort(), [1, 2, 3])
  const items = ['x', 'y', 'z'] as const
  assert.ok(take(50, () => rng.pick(items)).every((v) => items.includes(v)))
})
