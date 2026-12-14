import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { molnar, tempDir } from './helpers.ts'

const past = new Date('2020-01-01T00:00:00Z')

function generate(dir: string, ...args: string[]) {
  const result = molnar([
    'generate',
    'idem',
    '-f',
    'svg,png',
    '--scale',
    '1',
    '--out',
    dir,
    ...args,
  ])
  assert.equal(result.status, 0, result.stderr)
  return result.stdout
}

/** Backdates the outputs so any rewrite shows up as a changed mtime. */
function backdate(dir: string) {
  for (const name of ['idem.svg', 'idem.png', 'idem.molnar.json']) {
    if (existsSync(join(dir, name))) utimesSync(join(dir, name), past, past)
  }
}

const mtime = (dir: string, name: string) => statSync(join(dir, name)).mtimeMs

test('records how each image was made in a sidecar', () => {
  const dir = tempDir()
  generate(dir, '--density', '0.3')
  const meta = JSON.parse(readFileSync(join(dir, 'idem.molnar.json'), 'utf8'))
  assert.equal(meta.algorithm.id, 'flow')
  assert.equal(typeof meta.algorithm.version, 'number')
  assert.equal(meta.spec.seed, 'idem')
  assert.equal(typeof meta.spec.motif, 'string')
  assert.equal(meta.spec.density, 0.3)
  assert.match(meta.fingerprint, /^[0-9a-f]{64}$/)
  assert.deepEqual(Object.keys(meta.files), ['svg', 'png'])
  assert.equal(meta.files.png.path, 'idem.png')
  assert.match(meta.files.png.sha256, /^[0-9a-f]{64}$/)
})

test('a repeat run rewrites nothing', () => {
  const dir = tempDir()
  generate(dir)
  backdate(dir)
  const stdout = generate(dir)
  assert.match(stdout, /unchanged .*idem\.svg/)
  assert.match(stdout, /unchanged .*idem\.png/)
  for (const name of ['idem.svg', 'idem.png', 'idem.molnar.json']) {
    assert.equal(mtime(dir, name), past.getTime(), `${name} was rewritten`)
  }
})

test('changing a parameter regenerates the image', () => {
  const dir = tempDir()
  generate(dir)
  const before = readFileSync(join(dir, 'idem.svg'), 'utf8')
  const stdout = generate(dir, '--density', '0.9')
  assert.match(stdout, /written .*idem\.svg/)
  assert.notEqual(readFileSync(join(dir, 'idem.svg'), 'utf8'), before)
})

test('a missing or edited output is restored', () => {
  const dir = tempDir()
  generate(dir)
  const original = readFileSync(join(dir, 'idem.svg'), 'utf8')
  unlinkSync(join(dir, 'idem.png'))
  writeFileSync(join(dir, 'idem.svg'), '<svg/>')
  backdate(dir)
  const stdout = generate(dir)
  assert.match(stdout, /written .*idem\.png/)
  assert.match(stdout, /written .*idem\.svg/)
  assert.equal(readFileSync(join(dir, 'idem.svg'), 'utf8'), original)
})

test('only files whose bytes change are written', () => {
  const dir = tempDir()
  generate(dir)
  unlinkSync(join(dir, 'idem.png'))
  backdate(dir)
  generate(dir)
  assert.equal(mtime(dir, 'idem.svg'), past.getTime())
})

test('--force rewrites everything', () => {
  const dir = tempDir()
  generate(dir)
  backdate(dir)
  const stdout = generate(dir, '--force')
  assert.match(stdout, /written .*idem\.svg/)
  assert.notEqual(mtime(dir, 'idem.png'), past.getTime())
})

test('the sidecar sits next to the image for fixed file names', () => {
  const dir = tempDir()
  const result = molnar(['generate', 'fixed', '-f', 'svg', '--out', dir, '--name', 'hero'])
  assert.equal(result.status, 0, result.stderr)
  assert.ok(statSync(join(dir, 'hero.molnar.json')).isFile())
})
