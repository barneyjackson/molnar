import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { molnar, tempDir } from './helpers.ts'

function generate(dir: string, ...args: string[]) {
  const result = molnar(['generate', ...args, '--format', 'svg', '--out', dir])
  assert.equal(result.status, 0, result.stderr)
  return result
}

test('writes an SVG named after the slug', () => {
  const dir = tempDir()
  generate(dir, 'hello-world')
  const svg = readFileSync(join(dir, 'hello-world.svg'), 'utf8')
  assert.match(svg, /^<svg [^>]*width="1200" height="630"/)
})

test('the same slug always produces identical bytes', () => {
  const [a, b] = [tempDir(), tempDir()]
  generate(a, 'repeatable')
  generate(b, 'repeatable')
  assert.equal(
    readFileSync(join(a, 'repeatable.svg'), 'utf8'),
    readFileSync(join(b, 'repeatable.svg'), 'utf8'),
  )
})

test('different slugs produce different artwork', () => {
  const dir = tempDir()
  generate(dir, 'first-article')
  generate(dir, 'second-article')
  assert.notEqual(
    readFileSync(join(dir, 'first-article.svg'), 'utf8'),
    readFileSync(join(dir, 'second-article.svg'), 'utf8'),
  )
})

test('the slug is the seed unless one is given', () => {
  const [a, b, c] = [tempDir(), tempDir(), tempDir()]
  generate(a, 'renamed', '--seed', 'original')
  generate(b, 'original')
  generate(c, 'renamed')
  const read = (dir: string, slug: string) => readFileSync(join(dir, `${slug}.svg`), 'utf8')
  assert.equal(read(a, 'renamed'), read(b, 'original'))
  assert.notEqual(read(a, 'renamed'), read(c, 'renamed'))
})

test('honours custom dimensions', () => {
  const dir = tempDir()
  generate(dir, 'square', '--width', '800', '--height', '800')
  assert.match(readFileSync(join(dir, 'square.svg'), 'utf8'), /width="800" height="800"/)
})

test('rejects slugs that are not safe file names', () => {
  const result = molnar(['generate', '../escape', '--format', 'svg', '--out', tempDir()])
  assert.equal(result.status, 2)
  assert.match(result.stderr, /slug/)
  assert.ok(!existsSync(join(tempDir(), '..', 'escape.svg')))
})

test('writes every format into the output folder, creating it', () => {
  const dir = join(tempDir(), 'og', 'nested')
  const result = molnar(['generate', 'into-folder', '-f', 'svg,png', '-o', dir])
  assert.equal(result.status, 0, result.stderr)
  for (const file of ['into-folder.svg', 'into-folder.png', 'into-folder.molnar.json']) {
    assert.ok(existsSync(join(dir, file)), file)
  }
})

test('writes into the working folder by default', () => {
  const dir = tempDir()
  const result = molnar(['generate', 'here', '-f', 'svg'], dir)
  assert.equal(result.status, 0, result.stderr)
  assert.ok(existsSync(join(dir, 'here.svg')))
})

test('--name replaces the file name, and the sidecar follows it', () => {
  const dir = tempDir()
  const result = molnar(['generate', 'renamed', '-f', 'svg,webp', '-o', dir, '-n', 'hero'])
  assert.equal(result.status, 0, result.stderr)
  for (const file of ['hero.svg', 'hero.webp', 'hero.molnar.json']) {
    assert.ok(existsSync(join(dir, file)), file)
  }
  assert.ok(!existsSync(join(dir, 'renamed.svg')))
})

test('the folder and name can use the slug', () => {
  const dir = tempDir()
  const result = molnar([
    'generate',
    'my-post',
    '-f',
    'svg',
    '-o',
    join(dir, '{slug}'),
    '-n',
    'og-{slug}',
  ])
  assert.equal(result.status, 0, result.stderr)
  assert.ok(existsSync(join(dir, 'my-post', 'og-my-post.svg')))
})

for (const [name, message] of [
  ['hero.png', /name: .*without an extension/],
  ['a/hero', /name: .*--out/],
  ['{ext}', /name: unknown placeholder \{ext\}/],
] as const) {
  test(`refuses the name ${name}`, () => {
    const result = molnar(['generate', 'x', '-f', 'svg', '-o', tempDir(), '-n', name])
    assert.equal(result.status, 2)
    assert.match(result.stderr, message)
  })
}

test('explains that out is a folder when given an old-style path template', () => {
  const result = molnar(['generate', 'x', '-f', 'svg', '-o', join(tempDir(), '{slug}.{ext}')])
  assert.equal(result.status, 2)
  assert.match(result.stderr, /out: .*folder.*--name/)
})
