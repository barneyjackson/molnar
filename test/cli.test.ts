import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { molnar, repoRoot } from './helpers.ts'

test('reports the package version', () => {
  const pkg = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8'))
  const result = molnar(['--version'])
  assert.equal(result.status, 0)
  assert.equal(result.stdout.trim(), pkg.version)
})
