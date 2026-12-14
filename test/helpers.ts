import { spawnSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const cliPath = join(repoRoot, 'src/cli/main.ts')

export interface CliResult {
  status: number | null
  stdout: string
  stderr: string
}

/** Runs the CLI from source, the way an installed `molnar` bin would run. */
export function molnar(args: string[], cwd = repoRoot): CliResult {
  const result = spawnSync(process.execPath, ['--conditions=molnar-source', cliPath, ...args], {
    cwd,
    encoding: 'utf8',
  })
  return { status: result.status, stdout: result.stdout, stderr: result.stderr }
}

export function tempDir(): string {
  return mkdtempSync(join(tmpdir(), 'molnar-test-'))
}
