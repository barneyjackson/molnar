import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { flow } from '../src/algorithms/flow/index.ts'
import { squares } from '../src/algorithms/squares/index.ts'
import type { AnyAlgorithm } from '../src/core/registry.ts'
import { parseImageSpec, type ImageSpecInput } from '../src/core/params.ts'
import { renderSvg } from '../src/core/render.ts'
import { repoRoot } from './helpers.ts'

/**
 * Golden hashes of reference images. A mismatch means an algorithm now draws something
 * different for the same inputs. If that is intended, bump the algorithm's `version` (so
 * existing images are known to be stale) and refresh with `pnpm test:golden`.
 */
const goldenPath = join(repoRoot, 'test/golden/hashes.json')
const update = process.env.MOLNAR_UPDATE_GOLDEN === '1'

const fixtures: [name: string, algorithm: AnyAlgorithm, spec: ImageSpecInput][] = [
  ['default', flow, { slug: 'golden-flow', motif: 'default' }],
  ['dense', flow, { slug: 'golden-dense', motif: 'default', density: 0.9 }],
  ['branching', flow, { slug: 'golden-branching', motif: 'branching' }],
  ['interrupted', flow, { slug: 'golden-interrupted', motif: 'interrupted' }],
  ['connected', flow, { slug: 'golden-connected', motif: 'connected' }],
  [
    'effects',
    flow,
    {
      slug: 'golden-effects',
      motif: 'default',
      density: 0.2,
      effects: {
        perspective: 0.6,
        pressure: 0.6,
        focus: 0.5,
        light: 0.5,
        vignette: 0.5,
        glow: 0.3,
        grain: 0.3,
      },
    },
  ],
  ['square', flow, { slug: 'golden-square', motif: 'default', width: 600, height: 600 }],
  ['paper', flow, { slug: 'golden-paper', motif: 'branching', palette: 'paper' }],
  ['squares', squares, { slug: 'golden-squares', algorithm: 'squares' }],
  [
    'watermark',
    squares,
    { slug: 'golden-squares', algorithm: 'squares', watermark: 'test/golden/mark.svg' },
  ],
]

const golden: Record<string, string> = JSON.parse(readFileSync(goldenPath, 'utf8'))
const actual: Record<string, string> = {}

for (const [name, algorithm, input] of fixtures) {
  test(`${name} matches its reference image`, async () => {
    const svg = await renderSvg(parseImageSpec(input), algorithm, { cwd: repoRoot })
    const hash = `${algorithm.id}@${algorithm.version}:${createHash('sha256').update(svg).digest('hex')}`
    actual[name] = hash
    if (update) return
    assert.equal(
      hash,
      golden[name],
      `${name} changed. If intended, bump ${algorithm.id}'s version and run pnpm test:golden`,
    )
  })
}

if (update) {
  test.after(() => writeFileSync(goldenPath, `${JSON.stringify(actual, null, 2)}\n`))
}
