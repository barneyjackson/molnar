import type { Command } from 'commander'
import { configRegistry } from '../../core/batch.ts'
import { findConfig, loadConfig } from '../../core/config.ts'
import { AlgorithmRegistry, loadAlgorithm } from '../../core/registry.ts'

export function registerAlgorithms(program: Command): void {
  program
    .command('algorithms')
    .description('List the available algorithms, their versions and motifs.')
    .option(
      '-a, --algorithm <path>',
      'also load an algorithm from a file or package (repeatable)',
      (value: string, previous: string[]) => [...previous, value],
      [],
    )
    .option('-c, --config <file>', 'also list the algorithms a config file registers')
    .action(async (flags: { algorithm: string[]; config?: string }) => {
      const cwd = process.cwd()
      const registry = flags.config
        ? await configRegistry(await loadConfig(findConfig(cwd, flags.config)))
        : new AlgorithmRegistry(cwd)
      for (const specifier of flags.algorithm) registry.add(await loadAlgorithm(specifier, cwd))
      const rows = registry.list()
      const width = Math.max(...rows.map(([name]) => name.length))
      for (const [name, algorithm] of rows) {
        console.log(
          `${name.padEnd(width)}  v${algorithm.version}  ${algorithm.motifs.join(', ')}\n` +
            `${' '.repeat(width)}  ${algorithm.description}` +
            (algorithm.effects?.length
              ? `\n${' '.repeat(width)}  effects: ${algorithm.effects.join(', ')}`
              : ''),
        )
      }
    })
}
