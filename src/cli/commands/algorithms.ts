import type { Command } from 'commander'
import { AlgorithmRegistry } from '../../core/registry.ts'

export function registerAlgorithms(program: Command): void {
  program
    .command('algorithms')
    .description('List the algorithms, their versions and motifs.')
    .action(() => {
      const rows = new AlgorithmRegistry().list()
      const width = Math.max(...rows.map(({ id }) => id.length))
      const indent = ' '.repeat(width)
      for (const algorithm of rows) {
        console.log(
          `${algorithm.id.padEnd(width)}  v${algorithm.version}  ${algorithm.motifs.join(', ')}\n` +
            `${indent}  ${algorithm.description}` +
            (algorithm.effects?.length
              ? `\n${indent}  effects: ${algorithm.effects.join(', ')}`
              : ''),
        )
      }
    })
}
