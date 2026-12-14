import type { Command } from 'commander'
import { runBatch } from '../../core/batch.ts'
import { findConfig, loadConfig } from '../../core/config.ts'
import { displayPath } from '../display.ts'

export function registerBatch(program: Command): void {
  program
    .command('batch')
    .description('Generate every image listed in a config file.')
    .argument('[config]', 'config file (default: molnar.config.yaml, .yml or .json)')
    .option('--force', 'rewrite files even when nothing has changed')
    .option('-q, --quiet', 'print only the summary')
    .action(async (file: string | undefined, flags: { force?: boolean; quiet?: boolean }) => {
      const config = await loadConfig(findConfig(process.cwd(), file))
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
