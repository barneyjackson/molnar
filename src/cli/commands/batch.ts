import type { Command } from 'commander'
import { checkBatch, runBatch } from '../../core/batch.ts'
import { findConfig, loadConfig } from '../../core/config.ts'
import { displayPath } from '../display.ts'

interface BatchFlags {
  force?: boolean
  check?: boolean
  quiet?: boolean
}

export function registerBatch(program: Command): void {
  program
    .command('batch')
    .description('Generate every image listed in a config file.')
    .argument('[config]', 'config file (default: molnar.config.yaml, .yml or .json)')
    .option('--force', 'rewrite files even when nothing has changed')
    .option('--check', 'draw nothing; fail if any committed image is out of date')
    .option('-q, --quiet', 'print only the summary')
    .action(async (file: string | undefined, flags: BatchFlags) => {
      const config = await loadConfig(findConfig(process.cwd(), file))
      if (flags.check) {
        const results = await checkBatch(config, {
          onImage: ({ path, problem }) => {
            if (problem && !flags.quiet)
              console.log(`${'stale'.padEnd(9)} ${displayPath(path)}  ${problem}`)
          },
        })
        const stale = results.filter((r) => r.problem !== undefined).length
        console.log(
          `${results.length} image${results.length === 1 ? '' : 's'}: ` +
            `${results.length - stale} current, ${stale} stale`,
        )
        if (stale > 0) process.exitCode = 1
        return
      }
      const results = await runBatch(config, {
        force: flags.force,
        onImage: (result) => {
          if (flags.quiet) return
          const image = result.files.find((f) => f.format !== 'metadata')
          console.log(`${result.status.padEnd(9)} ${image ? displayPath(image.path) : result.slug}`)
        },
      })
      const written = results.filter((r) => r.status === 'written').length
      console.log(
        `${results.length} image${results.length === 1 ? '' : 's'}: ` +
          `${written} written, ${results.length - written} unchanged`,
      )
    })
}
