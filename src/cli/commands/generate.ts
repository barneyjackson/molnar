import type { Command } from 'commander'
import { generateImage } from '../../core/generate.ts'
import { parseImageSpec } from '../../core/params.ts'
import { builtinAlgorithms } from '../../core/registry.ts'
import { UsageError } from '../../core/errors.ts'
import { isUnsafeKey } from '../../lib/keys.ts'
import { palettes } from '../../lib/palette.ts'
import { displayPath } from '../display.ts'

interface GenerateFlags {
  seed?: string
  algorithm?: string
  motif?: string
  density?: string
  width?: string
  height?: string
  format?: string
  scale?: string
  out?: string
  name?: string
  palette?: string
  accent?: string
  invert?: boolean
  watermark?: string
  effect: string[]
  option: string[]
  force?: boolean
}

const num = (value: string | undefined) => (value === undefined ? undefined : Number(value))
const collect = (value: string, previous: string[]) => [...previous, value]

/** Parses `key=value` pairs. Values that read as JSON (numbers, booleans) are typed. */
export function parseOptions(pairs: readonly string[]): Record<string, unknown> {
  const options: Record<string, unknown> = {}
  for (const pair of pairs) {
    const eq = pair.indexOf('=')
    if (eq < 1) throw new UsageError(`--option: expected key=value, got "${pair}"`)
    const key = pair.slice(0, eq)
    if (isUnsafeKey(key)) throw new UsageError(`--option: "${key}" cannot be used as a name`)
    const raw = pair.slice(eq + 1)
    let value: unknown = raw
    try {
      value = JSON.parse(raw)
    } catch {
      // Not JSON: keep it as a string.
    }
    options[key] = value
  }
  return options
}

/**
 * Parses `--effect` values: `vignette` switches an effect on, `vignette=0.6` sets its strength and
 * `focus.style=point` sets one of its settings.
 */
export function parseEffects(values: readonly string[]): Record<string, unknown> {
  const effects: Record<string, unknown> = {}
  for (const value of values) {
    const eq = value.indexOf('=')
    const key = eq === -1 ? value : value.slice(0, eq)
    const [name, setting, ...rest] = key.split('.')
    if (!name || rest.length > 0 || (setting !== undefined && (!setting || eq === -1))) {
      throw new UsageError(
        `--effect: expected name, name=strength or name.setting=value, got "${value}"`,
      )
    }
    const unsafe = [name, setting].find((part) => part !== undefined && isUnsafeKey(part))
    if (unsafe) throw new UsageError(`--effect: "${unsafe}" cannot be used as a name`)
    const parsed = eq === -1 ? true : parseOptions([`v=${value.slice(eq + 1)}`]).v
    const current = effects[name]
    const settings: Record<string, unknown> =
      typeof current === 'object' && current !== null
        ? { ...current }
        : typeof current === 'number'
          ? { strength: current }
          : {}
    if (setting !== undefined) {
      effects[name] = { ...settings, [setting]: parsed }
    } else if (Object.keys(settings).length > 0) {
      effects[name] = typeof parsed === 'number' ? { ...settings, strength: parsed } : settings
    } else {
      effects[name] = parsed
    }
  }
  return effects
}

export function registerGenerate(program: Command): void {
  program
    .command('generate')
    .description('Generate the artwork for one slug.')
    .argument('<slug>', 'identifier for the image, usually the article slug; also the default seed')
    .option('--seed <seed>', 'seed string (default: the slug)')
    .option(
      '-a, --algorithm <name>',
      `algorithm to draw with: ${builtinAlgorithms.map((a) => a.id).join(', ')}; pin a version with name@1`,
    )
    .option(
      '-m, --motif <motif>',
      "one of the algorithm's motifs, or any to let the seed pick (default: the first)",
    )
    .option('-d, --density <0-1>', 'how busy the image is, from 0 to 1')
    .option('-W, --width <px>', 'width in pixels')
    .option('-H, --height <px>', 'height in pixels')
    .option('-f, --format <list>', 'comma-separated formats: svg, png, webp')
    .option('--scale <n>', 'pixel density for PNG and WebP')
    .option('-o, --out <dir>', 'folder to write into (default: the working folder)')
    .option('-n, --name <name>', 'file name without an extension (default: the slug)')
    .option('-p, --palette <name>', `named palette: ${Object.keys(palettes).join(', ')}`)
    .option('--accent <hex>', "override the palette's accent colour")
    .option('-i, --invert', 'swap background and ink colours')
    .option('--watermark <file>', 'SVG to draw small and faint in the bottom-right corner')
    .option(
      '-e, --effect <name[=strength]>',
      'effect to apply, optionally with a strength from 0 to 1 or a setting: focus.style=point (repeatable)',
      collect,
      [],
    )
    .option('--option <key=value>', 'algorithm-specific option (repeatable)', collect, [])
    .option('--force', 'rewrite files even when nothing has changed')
    .action(async (slug: string, flags: GenerateFlags) => {
      const palette =
        flags.accent === undefined
          ? flags.palette
          : { base: flags.palette ?? 'faro', accent: flags.accent }
      const spec = parseImageSpec({
        slug,
        seed: flags.seed,
        algorithm: flags.algorithm,
        motif: flags.motif,
        density: num(flags.density),
        width: num(flags.width),
        height: num(flags.height),
        formats: flags.format?.split(',').map((f) => f.trim()),
        scale: num(flags.scale),
        out: flags.out,
        name: flags.name,
        palette,
        invert: flags.invert,
        watermark: flags.watermark,
        effects: parseEffects(flags.effect),
        options: parseOptions(flags.option),
      })
      const files = await generateImage(spec, { cwd: process.cwd(), force: flags.force })
      for (const file of files) console.log(`${file.status.padEnd(9)} ${displayPath(file.path)}`)
    })
}
