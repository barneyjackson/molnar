import assert from 'node:assert/strict'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { molnar, repoRoot, tempDir } from './helpers.ts'

function project(config: string, name = 'molnar.config.yaml'): string {
  const dir = tempDir()
  writeFileSync(join(dir, name), config)
  return dir
}

const config = `
algorithms:
  squares: ./algorithms/molnar-squares.ts
defaults:
  out: articles/{slug}
  name: hero
  formats: [svg]
  palette:
    accent: '#4fb0de'
images:
  - slug: first-post
    motif: default
  - slug: second-post
    density: 0.8
    palette:
      ink: '#cccccc'
  - slug: squares-post
    algorithm: squares
    options:
      columns: 5
`

/** A project with its own algorithm, and molnar and zod installed as they would be by pnpm. */
function withSquares(dir: string): string {
  mkdirSync(join(dir, 'node_modules'))
  symlinkSync(repoRoot, join(dir, 'node_modules', 'molnar'))
  symlinkSync(join(repoRoot, 'node_modules', 'zod'), join(dir, 'node_modules', 'zod'))
  mkdirSync(join(dir, 'algorithms'))
  copyFileSync(
    join(repoRoot, 'examples/algorithms/molnar-squares.ts'),
    join(dir, 'algorithms/molnar-squares.ts'),
  )
  return dir
}

test('generates every image in the config found in the working directory', () => {
  const dir = withSquares(project(config))
  const result = molnar(['batch'], dir)
  assert.equal(result.status, 0, result.stderr)
  for (const slug of ['first-post', 'second-post', 'squares-post']) {
    assert.ok(existsSync(join(dir, 'articles', slug, 'hero.svg')), slug)
    assert.ok(existsSync(join(dir, 'articles', slug, 'hero.molnar.json')), slug)
  }
  assert.match(result.stdout, /3 images: 3 written, 0 unchanged/)
})

test('images inherit defaults and override them', () => {
  const dir = withSquares(project(config))
  molnar(['batch'], dir)
  const meta = (slug: string) =>
    JSON.parse(readFileSync(join(dir, 'articles', slug, 'hero.molnar.json'), 'utf8'))
  assert.equal(meta('first-post').spec.motif, 'default')
  assert.equal(meta('first-post').spec.palette.accent, '#4fb0de')
  assert.equal(meta('second-post').spec.palette.ink, '#cccccc')
  assert.equal(meta('second-post').spec.palette.accent, '#4fb0de')
  assert.equal(meta('squares-post').algorithm.id, 'molnar-squares')
  assert.equal(meta('squares-post').spec.options.columns, 5)
})

test('a repeat batch leaves everything unchanged', () => {
  const dir = withSquares(project(config))
  molnar(['batch'], dir)
  const result = molnar(['batch'], dir)
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /3 images: 0 written, 3 unchanged/)
})

test('reads a JSON config given as an argument, relative to its own folder', () => {
  const dir = project(
    JSON.stringify({ images: [{ slug: 'json-post', formats: ['svg'], out: 'out' }] }),
    'images.json',
  )
  const result = molnar(['batch', join(dir, 'images.json')], tempDir())
  assert.equal(result.status, 0, result.stderr)
  assert.ok(existsSync(join(dir, 'out', 'json-post.svg')))
})

test('reports every invalid image with its position', () => {
  const dir = project(`
images:
  - slug: fine
  - slug: bad density
    density: 3
  - motif: default
`)
  const result = molnar(['batch'], dir)
  assert.equal(result.status, 2)
  assert.match(result.stderr, /images\.1\.slug: /)
  assert.match(result.stderr, /images\.1\.density: /)
  assert.match(result.stderr, /images\.2\.slug: /)
  assert.ok(!existsSync(join(dir, 'fine.png')), 'nothing is generated when the config is invalid')
})

test('refuses two images that write the same file', () => {
  const dir = project(`
defaults:
  name: hero
images:
  - slug: one
  - slug: two
`)
  const result = molnar(['batch'], dir)
  assert.equal(result.status, 2)
  assert.match(result.stderr, /images\.0 and images\.1 both write .*hero\.png/)
})

test('explains a missing config', () => {
  const result = molnar(['batch'], tempDir())
  assert.equal(result.status, 2)
  assert.match(result.stderr, /molnar\.config\.yaml/)
})

test('rejects unknown keys at the top level', () => {
  const result = molnar(['batch'], project('image:\n  - slug: typo\n'))
  assert.equal(result.status, 2)
  assert.match(result.stderr, /image/)
})

test('lists algorithms registered in a config', () => {
  const dir = withSquares(project(config))
  const result = molnar(['algorithms', '--config', 'molnar.config.yaml'], dir)
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /squares\s+v1\s+drift, order/)
})
