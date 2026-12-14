import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { brandFiles, loadFont } from '../scripts/brand.ts'
import { repoRoot } from './helpers.ts'

test('the committed wordmark files are current; run `pnpm brand` if this fails', () => {
  const files = brandFiles(
    loadFont(
      join(
        repoRoot,
        'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff',
      ),
    ),
  )
  assert.deepEqual(Object.keys(files), [
    'docs/brand/molnar-light.svg',
    'docs/brand/molnar-dark.svg',
  ])
  for (const [file, content] of Object.entries(files)) {
    assert.equal(readFileSync(join(repoRoot, file), 'utf8'), content, file)
    assert.match(
      content,
      /viewBox="0 0 [\d.]+ [\d.]+"/,
      `${file} has a viewBox, so it works as a watermark`,
    )
  }
})
