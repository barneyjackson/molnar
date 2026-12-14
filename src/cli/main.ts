#!/usr/bin/env node
import { Command, CommanderError } from 'commander'
import { GenerationError, UsageError } from '../core/errors.ts'
import { version } from '../version.ts'
import { registerAlgorithms } from './commands/algorithms.ts'
import { registerBatch } from './commands/batch.ts'
import { registerGenerate } from './commands/generate.ts'

const program = new Command()
  .name('molnar')
  .description('Deterministic procedural artwork for article hero and social images.')
  .version(version)
  .option('--debug', 'show stack traces for errors')
  .exitOverride()

registerGenerate(program)
registerBatch(program)
registerAlgorithms(program)

try {
  await program.parseAsync()
} catch (error) {
  process.exitCode = report(error)
}

function report(error: unknown): number {
  if (error instanceof CommanderError) {
    // Commander has already printed its message; help and version exit cleanly.
    return error.exitCode === 0 ? 0 : 2
  }
  const debug = program.opts<{ debug?: boolean }>().debug
  if (debug) console.error(error)
  if (error instanceof UsageError) {
    console.error(`molnar: ${error.message.replaceAll('\n', '\nmolnar: ')}`)
    return 2
  }
  if (error instanceof GenerationError) {
    const cause = error.cause instanceof Error ? `: ${error.cause.message}` : ''
    console.error(`molnar: ${error.message}${cause}`)
    return 1
  }
  if (!debug) console.error(`molnar: ${error instanceof Error ? error.message : String(error)}`)
  return 1
}
