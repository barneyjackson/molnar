import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { flow } from '../src/algorithms/flow/index.ts'
import { GenerationError } from '../src/core/errors.ts'
import { parseImageSpec, slugSchema } from '../src/core/params.ts'
import { AlgorithmRegistry, algorithmProblems, builtinAlgorithms } from '../src/core/registry.ts'
import { renderSvg } from '../src/core/render.ts'
import { molnar, tempDir } from './helpers.ts'

function generate(dir: string, slug: string, ...args: string[]) {
  return molnar(['generate', slug, '-f', 'svg', '--out', dir, ...args], dir)
}

test('draws with a built-in algorithm picked by name', () => {
  const dir = tempDir()
  const result = generate(dir, 'demo', '--algorithm', 'squares')
  assert.equal(result.status, 0, result.stderr)
  const meta = JSON.parse(readFileSync(join(dir, 'demo.molnar.json'), 'utf8'))
  assert.deepEqual(meta.algorithm, { id: 'squares', version: 1 })
  assert.match(readFileSync(join(dir, 'demo.svg'), 'utf8'), /^<svg/)
})

test('refuses an algorithm file, naming the built-ins', () => {
  const dir = tempDir()
  writeFileSync(join(dir, 'plain.mjs'), 'export default {}\n')
  for (const reference of ['./plain.mjs', join(dir, 'plain.mjs')]) {
    const result = generate(dir, 'x', '--algorithm', reference)
    assert.equal(result.status, 2)
    assert.match(result.stderr, /unknown algorithm ".*plain\.mjs" \(available: flow, squares\)/)
  }
})

test('never imports an installed package named as an algorithm', () => {
  const dir = tempDir()
  const pkg = join(dir, 'node_modules', 'molnar-algorithm-plain')
  mkdirSync(pkg, { recursive: true })
  writeFileSync(
    join(pkg, 'package.json'),
    JSON.stringify({ name: 'molnar-algorithm-plain', type: 'module', main: 'index.js' }),
  )
  const marker = join(dir, 'imported')
  writeFileSync(
    join(pkg, 'index.js'),
    `import { writeFileSync } from 'node:fs'\nwriteFileSync(${JSON.stringify(marker)}, '')\n`,
  )
  const result = generate(dir, 'x', '--algorithm', 'molnar-algorithm-plain')
  assert.equal(result.status, 2)
  assert.match(result.stderr, /unknown algorithm "molnar-algorithm-plain"/)
  assert.equal(existsSync(marker), false, 'the package was imported')
})

test('validates algorithm options and applies their defaults', () => {
  const dir = tempDir()
  const ok = generate(dir, 'opts', '--algorithm', 'squares', '--option', 'columns=4')
  assert.equal(ok.status, 0, ok.stderr)
  const meta = JSON.parse(readFileSync(join(dir, 'opts.molnar.json'), 'utf8'))
  assert.equal(meta.spec.options.columns, 4)
  assert.equal(typeof meta.spec.options.rings, 'number')

  const bad = generate(dir, 'opts', '--algorithm', 'squares', '--option', 'columns=lots')
  assert.equal(bad.status, 2)
  assert.match(bad.stderr, /options\.columns/)
})

test('every built-in algorithm is well formed, with an id that is safe in a file name', () => {
  for (const algorithm of builtinAlgorithms) {
    assert.deepEqual(algorithmProblems(algorithm), [], algorithm.id)
    assert.ok(slugSchema.safeParse(algorithm.id).success, algorithm.id)
  }
})

test('rejects an algorithm that declares a motif called any', () => {
  assert.match(algorithmProblems({ ...flow, motifs: ['any'] }).join(), /"any" is reserved/)
})

test('rejects an algorithm whose id could escape the output folder', () => {
  assert.match(algorithmProblems({ ...flow, id: '../flow' }).join(), /"id"/)
  assert.throws(() => new AlgorithmRegistry([{ ...flow, id: '../flow' }]), /"id"/)
})

test('reports an unknown algorithm name with the available ones', () => {
  const result = generate(tempDir(), 'x', '--algorithm', 'nonesuch')
  assert.equal(result.status, 2)
  assert.match(result.stderr, /unknown algorithm "nonesuch" \(available: flow, squares\)/)
})

test('refuses a pinned version that is not installed', () => {
  const ok = generate(tempDir(), 'x', '--algorithm', 'flow@1')
  assert.equal(ok.status, 0, ok.stderr)
  const result = generate(tempDir(), 'x', '--algorithm', 'flow@99')
  assert.equal(result.status, 2)
  assert.match(result.stderr, /flow@99/)
})

test('refuses a motif the algorithm does not have', () => {
  const result = generate(tempDir(), 'x', '--motif', 'spiral')
  assert.equal(result.status, 2)
  assert.match(result.stderr, /has no motif "spiral" \(available: default/)
})

test('an algorithm that throws fails generation', async () => {
  const broken = {
    ...flow,
    render: () => {
      throw new Error('boom')
    },
  }
  await assert.rejects(
    renderSvg(parseImageSpec({ slug: 'x' }), broken),
    (error: unknown) =>
      error instanceof GenerationError && /flow failed to render "x"/.test(error.message),
  )
})

test('lists the built-in algorithms', () => {
  const result = molnar(['algorithms'])
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /flow\s+v1\s+default/)
  assert.match(result.stdout, /effects: perspective, pressure/)
  assert.match(result.stdout, /squares\s+v1\s+drift, order/)
})
