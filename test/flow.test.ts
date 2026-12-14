import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fields, type Field } from '../src/algorithms/flow/fields.ts'
import { flow } from '../src/algorithms/flow/index.ts'
import { flowLines } from '../src/lib/flow.ts'
import { createRng } from '../src/lib/rng.ts'
import { UsageError } from '../src/core/errors.ts'
import { parseImageSpec, type ImageSpecInput } from '../src/core/params.ts'
import { renderSvg, resolveSpec } from '../src/core/render.ts'

const render = (input: Partial<ImageSpecInput>) =>
  renderSvg(parseImageSpec({ slug: 'flow-test', ...input }), flow)

test('draws ink lines on the background', async () => {
  const svg = await render({ motif: 'default' })
  assert.match(svg, /<rect width="1200" height="630" fill="#0d0d10"\/>/)
  assert.match(svg, /#e6e6e6/)
})

test('picks out a few lines in the accent colour', async () => {
  assert.match(await render({ motif: 'default' }), /#ffd24a/)
  assert.doesNotMatch(await render({ motif: 'default', options: { threads: 0 } }), /#ffd24a/)
})

test('density changes how many lines are drawn', async () => {
  const sparse = await render({ motif: 'default', density: 0.1 })
  const dense = await render({ motif: 'default', density: 0.9 })
  assert.ok(dense.length > sparse.length * 1.3)
})

test('rejects unknown options', async () => {
  await assert.rejects(render({ options: { threads: -1 } }), UsageError)
  await assert.rejects(render({ options: { sparkle: true } }), /options: /)
})

test('scales its composition to the canvas', async () => {
  const svg = await render({ width: 800, height: 800 })
  assert.match(svg, /width="800" height="800"/)
  assert.match(svg, /transform="scale\(1\.26984\)"/)
})

test('without a motif, every slug gets the default motif', async () => {
  for (let i = 0; i < 4; i++) {
    const spec = parseImageSpec({ slug: `article-${i}` })
    assert.equal((await resolveSpec(spec, flow)).motif, 'default')
  }
})

test('motif any gives each slug a stable motif chosen by its seed', async () => {
  const motifs = new Set<string>()
  for (let i = 0; i < 16; i++) {
    const spec = parseImageSpec({ slug: `article-${i}`, motif: 'any' })
    const { motif } = await resolveSpec(spec, flow)
    assert.equal((await resolveSpec(spec, flow)).motif, motif)
    motifs.add(motif)
  }
  assert.deepEqual([...motifs].sort(), [...flow.motifs].sort())
})

const context = (motif: string) => ({
  width: 1200,
  height: 630,
  seed: 'fields',
  rng: createRng('fields'),
  motif,
  density: 0.5,
  palette: { background: '#000000', ink: '#ffffff', accent: '#ffff00' },
  effects: {},
})

/** How much the field direction varies across a vertical strip of the canvas. */
function turbulence(field: Field, x0: number, x1: number): number {
  let total = 0
  let n = 0
  for (let x = x0; x < x1; x += 10) {
    for (let y = 0; y < 630; y += 10) {
      const a = field.angle(x, y)
      const b = field.angle(x + 10, y)
      total += Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
      n++
    }
  }
  return total / n
}

test('every motif draws a different picture', async () => {
  const svgs = await Promise.all(flow.motifs.map((motif) => render({ motif })))
  assert.equal(new Set(svgs).size, flow.motifs.length)
})

test('connected settles from turbulent on the left to calm on the right', () => {
  const field = fields.connected(context('connected'), 1200, 630)
  assert.ok(turbulence(field, 0, 300) > turbulence(field, 900, 1200) * 3)
})

test('branching is busier than default', () => {
  const calm = fields.default(context('default'), 1200, 630)
  const branching = fields.branching(context('branching'), 1200, 630)
  assert.ok(turbulence(branching, 0, 1200) > turbulence(calm, 0, 1200))
})

test('interrupted splits the canvas into sub-flows that lines cannot cross', () => {
  const field = fields.interrupted(context('interrupted'), 1200, 630)
  const regions = new Set<number>()
  for (let x = 0; x <= 1200; x += 20) {
    for (let y = 0; y <= 630; y += 20) regions.add(field.region?.(x, y) ?? 0)
  }
  assert.ok(regions.size >= 2, `${regions.size} region`)
  const lines = flowLines({
    width: 1200,
    height: 630,
    angle: field.angle,
    stop: field.stop,
    rng: createRng('cross'),
    lines: 300,
  })
  for (const line of lines) {
    const own = field.region?.(...(line[0] as [number, number]))
    assert.ok(
      line.every(([x, y]) => field.region?.(x, y) === own),
      'a line crossed into another sub-flow',
    )
  }
})
