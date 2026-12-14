import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import sharp from 'sharp'
import { molnar, tempDir } from './helpers.ts'

function generate(dir: string, ...args: string[]) {
  const result = molnar(['generate', ...args, '--out', dir])
  assert.equal(result.status, 0, result.stderr)
}

test('writes a PNG at twice the artwork size by default', async () => {
  const dir = tempDir()
  generate(dir, 'raster')
  const meta = await sharp(join(dir, 'raster.png')).metadata()
  assert.equal(meta.format, 'png')
  assert.deepEqual([meta.width, meta.height], [2400, 1260])
})

test('writes every requested format at the requested scale', async () => {
  const dir = tempDir()
  generate(dir, 'formats', '--format', 'svg,png,webp', '--scale', '1')
  const png = await sharp(join(dir, 'formats.png')).metadata()
  const webp = await sharp(join(dir, 'formats.webp')).metadata()
  assert.deepEqual([png.width, png.height], [1200, 630])
  assert.equal(webp.format, 'webp')
  assert.deepEqual([webp.width, webp.height], [1200, 630])
  assert.match(readFileSync(join(dir, 'formats.svg'), 'utf8'), /^<svg/)
})

test('raster output is identical across runs', async () => {
  const [a, b] = [tempDir(), tempDir()]
  generate(a, 'stable', '--format', 'png,webp', '--scale', '1')
  generate(b, 'stable', '--format', 'png,webp', '--scale', '1')
  for (const ext of ['png', 'webp']) {
    const pixels = (dir: string) =>
      sharp(join(dir, `stable.${ext}`))
        .raw()
        .toBuffer()
    assert.ok((await pixels(a)).equals(await pixels(b)), `${ext} pixels differ`)
  }
})

test('names the allowed values for an unknown format', () => {
  const result = molnar(['generate', 'bad', '--format', 'gif', '--out', tempDir()])
  assert.equal(result.status, 2)
  assert.match(result.stderr, /formats\.0: .*svg.*png.*webp/)
})
