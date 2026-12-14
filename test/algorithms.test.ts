import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { flow } from '../src/algorithms/flow/index.ts'
import { algorithmProblems } from '../src/core/registry.ts'
import { molnar, tempDir } from './helpers.ts'

const squares = './examples/algorithms/molnar-squares.ts'

function generate(dir: string, slug: string, ...args: string[]) {
  return molnar(['generate', slug, '-f', 'svg', '--out', dir, ...args])
}

const plainAlgorithm = `export default {
  id: 'plain',
  version: 3,
  description: 'A flat colour.',
  motifs: ['flat'],
  render: (ctx) =>
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + ctx.width + '" height="' + ctx.height +
    '"><rect width="100%" height="100%" fill="' + ctx.palette.accent + '"/></svg>',
}
`

test('loads a TypeScript algorithm from a file', () => {
  const dir = tempDir()
  const result = generate(dir, 'demo', '--algorithm', squares)
  assert.equal(result.status, 0, result.stderr)
  const meta = JSON.parse(readFileSync(join(dir, 'demo.molnar.json'), 'utf8'))
  assert.deepEqual(meta.algorithm, { id: 'molnar-squares', version: 1 })
  assert.equal(meta.spec.algorithm, squares)
  assert.match(readFileSync(join(dir, 'demo.svg'), 'utf8'), /^<svg/)
})

test('external algorithms are deterministic too', () => {
  const [a, b] = [tempDir(), tempDir()]
  generate(a, 'demo', '--algorithm', squares)
  generate(b, 'demo', '--algorithm', squares)
  assert.equal(readFileSync(join(a, 'demo.svg'), 'utf8'), readFileSync(join(b, 'demo.svg'), 'utf8'))
})

test('loads a JavaScript algorithm from an absolute path', () => {
  const dir = tempDir()
  const file = join(dir, 'plain.mjs')
  writeFileSync(file, plainAlgorithm)
  const result = generate(dir, 'flat', '--algorithm', file, '--palette', 'faro')
  assert.equal(result.status, 0, result.stderr)
  assert.match(readFileSync(join(dir, 'flat.svg'), 'utf8'), /fill="#ffd24a"/)
})

test('validates algorithm options and applies their defaults', () => {
  const dir = tempDir()
  const ok = generate(dir, 'opts', '--algorithm', squares, '--option', 'columns=4')
  assert.equal(ok.status, 0, ok.stderr)
  const meta = JSON.parse(readFileSync(join(dir, 'opts.molnar.json'), 'utf8'))
  assert.equal(meta.spec.options.columns, 4)
  assert.equal(typeof meta.spec.options.rings, 'number')

  const bad = generate(dir, 'opts', '--algorithm', squares, '--option', 'columns=lots')
  assert.equal(bad.status, 2)
  assert.match(bad.stderr, /options\.columns/)
})

test('rejects an algorithm that declares a motif called any', () => {
  assert.match(algorithmProblems({ ...flow, motifs: ['any'] }).join(), /"any" is reserved/)
})

test('rejects a module that is not an algorithm', () => {
  const dir = tempDir()
  const file = join(dir, 'broken.mjs')
  writeFileSync(file, 'export default { id: "broken" }\n')
  const result = generate(dir, 'x', '--algorithm', file)
  assert.equal(result.status, 2)
  assert.match(result.stderr, /not a molnar algorithm/)
  assert.match(result.stderr, /render/)
})

test('reports a missing algorithm file', () => {
  const result = generate(tempDir(), 'x', '--algorithm', './nowhere/algo.ts')
  assert.equal(result.status, 2)
  assert.match(result.stderr, /cannot load algorithm "\.\/nowhere\/algo\.ts"/)
})

test('reports an unknown algorithm name with the available ones', () => {
  const result = generate(tempDir(), 'x', '--algorithm', 'nonesuch')
  assert.equal(result.status, 2)
  assert.match(result.stderr, /flow/)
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

test('an algorithm that throws fails generation', () => {
  const dir = tempDir()
  const file = join(dir, 'throws.mjs')
  writeFileSync(
    file,
    plainAlgorithm.replace(
      'render: (ctx) =>',
      "render: () => { throw new Error('boom') }, unused: (ctx) =>",
    ),
  )
  const result = generate(dir, 'x', '--algorithm', file)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /plain failed to render "x": boom/)
})

test('lists available algorithms', () => {
  const result = molnar(['algorithms', '--algorithm', squares])
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /flow\s+v1\s+default/)
  assert.match(result.stdout, /effects: perspective, pressure/)
  assert.match(result.stdout, /molnar-squares\s+v1/)
})

test('loads an algorithm from an installed package by name', () => {
  const dir = tempDir()
  const pkg = join(dir, 'node_modules', 'molnar-algorithm-plain')
  mkdirSync(pkg, { recursive: true })
  writeFileSync(
    join(pkg, 'package.json'),
    JSON.stringify({ name: 'molnar-algorithm-plain', type: 'module', main: 'index.js' }),
  )
  writeFileSync(join(pkg, 'index.js'), plainAlgorithm)
  const result = molnar(
    ['generate', 'pkg', '-f', 'svg', '--algorithm', 'molnar-algorithm-plain'],
    dir,
  )
  assert.equal(result.status, 0, result.stderr)
  assert.match(readFileSync(join(dir, 'pkg.svg'), 'utf8'), /fill="#ffd24a"/)
})
