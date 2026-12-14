import { z } from 'zod'
import type { Palette } from '../lib/palette.ts'
import { createRng, type Rng } from '../lib/rng.ts'
import { el, fmt } from '../lib/svg.ts'
import { GenerationError, UsageError } from './errors.ts'
import { watermarkElement, type ResolvedWatermark } from './watermark.ts'
import type { AnyAlgorithm } from './registry.ts'

const strength = z.number().min(0).max(1)

/** An effect is switched on with `true`, a strength from 0 to 1, or an object of settings. */
function toggle<Settings extends z.ZodObject>(settings: Settings) {
  return z.union([z.boolean(), strength, settings]).optional()
}

export const effectsSchema = z
  .object({
    /** Edges fade into the background, settling the eye on the middle. */
    vignette: toggle(z.object({ strength: strength.optional() }).strict()),
    /** Depth of field: a band (tilt-shift) or a point kept sharp, the rest blurred. */
    focus: toggle(
      z
        .object({
          strength: strength.optional(),
          style: z.enum(['band', 'point']).optional(),
          /** Centre of the sharp region, as fractions of width and height. */
          at: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]).optional(),
          /** Tilt of the band in degrees; 0 is horizontal. */
          angle: z.number().min(-90).max(90).optional(),
          /** Width of the sharp region as a fraction of the shorter side. */
          size: z.number().min(0).max(1).optional(),
        })
        .strict(),
    ),
    /** Light falling across the picture, brighter on one side and dimmer on the other. */
    light: toggle(
      z
        .object({
          strength: strength.optional(),
          /** Where the light comes from, in degrees clockwise from the top. */
          angle: z.number().min(-180).max(180).optional(),
        })
        .strict(),
    ),
    /** Lines bloom into the ground around them: halos on dark, ink bleed on light. */
    glow: toggle(z.object({ strength: strength.optional() }).strict()),
    /** The drawing seen on a plane tilted away from the viewer: lines thin and bunch with distance. */
    perspective: toggle(z.object({ strength: strength.optional() }).strict()),
    /** Pen pressure: line weight and ink wander, and the pen skips now and then. */
    pressure: toggle(z.object({ strength: strength.optional() }).strict()),
    /** Fine seeded film grain over the whole picture. */
    grain: toggle(z.object({ strength: strength.optional() }).strict()),
  })
  .strict()

export type EffectsInput = z.output<typeof effectsSchema>

export interface ResolvedEffects {
  vignette?: { strength: number }
  focus?: {
    strength: number
    style: 'band' | 'point'
    at: [number, number]
    angle: number
    size: number
  }
  light?: { strength: number; angle: number }
  glow?: { strength: number }
  grain?: { strength: number }
  perspective?: { strength: number }
  pressure?: { strength: number }
}

/** Effects that change how an algorithm draws, rather than finishing what it drew. */
export type DrawingEffect = 'perspective' | 'pressure'

/** The drawing effects an algorithm is asked to apply. */
export type DrawingEffects = Pick<ResolvedEffects, DrawingEffect>

export type EffectName = keyof ResolvedEffects

/** Settings with every default filled in. Seed-dependent defaults come from `rng`. */
type Resolver<Name extends EffectName> = (
  settings: Record<string, unknown> & { strength: number },
  rng: Rng,
) => NonNullable<ResolvedEffects[Name]>

const resolvers: { [Name in EffectName]: Resolver<Name> } = {
  vignette: ({ strength }) => ({ strength }),
  focus: (settings, rng) => {
    const style = (settings.style as 'band' | 'point' | undefined) ?? 'band'
    const round = (n: number) => Math.round(n * 1000) / 1000
    const at = (settings.at as [number, number] | undefined) ?? [
      round(style === 'band' ? 0.5 : rng.float(0.3, 0.7)),
      round(rng.float(0.35, 0.65)),
    ]
    return {
      strength: settings.strength,
      style,
      at,
      angle: (settings.angle as number | undefined) ?? round(rng.float(-15, 15)),
      size: (settings.size as number | undefined) ?? 0.3,
    }
  },
  light: (settings, rng) => ({
    strength: settings.strength,
    angle: (settings.angle as number | undefined) ?? Math.round(rng.float(-60, 60)),
  }),
  glow: ({ strength }) => ({ strength }),
  grain: ({ strength }) => ({ strength }),
  perspective: ({ strength }) => ({ strength }),
  pressure: ({ strength }) => ({ strength }),
}

export const drawingEffects: readonly DrawingEffect[] = ['perspective', 'pressure']

/** Normalises the requested effects and fills in their defaults, some chosen by the seed. */
export function resolveEffects(
  input: EffectsInput,
  seed: string,
  algorithm: AnyAlgorithm,
): ResolvedEffects {
  const rng = createRng(seed).fork('effects')
  const resolved: Record<string, unknown> = {}
  for (const name of Object.keys(resolvers) as EffectName[]) {
    const value = input[name]
    if (value === undefined || value === false) continue
    if ((drawingEffects as readonly string[]).includes(name)) {
      const supported = algorithm.effects ?? []
      if (!supported.includes(name as DrawingEffect)) {
        throw new UsageError(
          `effects.${name}: ${algorithm.id} does not support this effect` +
            ` (supported: ${supported.length > 0 ? supported.join(', ') : 'none'})`,
        )
      }
    }
    const settings =
      value === true ? {} : typeof value === 'number' ? { strength: value } : { ...value }
    resolved[name] = resolvers[name](
      { ...settings, strength: settings.strength ?? 0.5 },
      rng.fork(name),
    )
  }
  return resolved as ResolvedEffects
}

/** A hex colour's channels from 0 to 1. */
function rgb(hex: string): [number, number, number] {
  const h =
    hex.length === 4
      ? hex
          .slice(1)
          .split('')
          .map((c) => c + c)
          .join('')
      : hex.slice(1)
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number]
}

/** Relative luminance, from 0 (black) to 1 (white). */
function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * (r as number) + 0.7152 * (g as number) + 0.0722 * (b as number)
}

/** A filter region a little larger than the canvas. */
function bleed(width: number, height: number) {
  const pad = Math.max(width, height) * 0.05
  return { x: -pad, y: -pad, width: width + pad * 2, height: height + pad * 2 }
}

export interface FinishContext {
  width: number
  height: number
  seed: string
  /** The colours the image was drawn with, after any inversion. */
  palette: Palette
  /** Drawn last, over every effect. */
  watermark?: ResolvedWatermark
}

/**
 * Applies the finishing effects to a drawn SVG: overlays and filters wrapped around the
 * algorithm's own markup, so they work the same for every algorithm.
 */
export function finish(svg: string, effects: ResolvedEffects, ctx: FinishContext): string {
  const { width, height, palette } = ctx
  const defs: string[] = []
  const overlays: string[] = []
  // Effects that need the artwork more than once refer to it by this id.
  let shared = false
  const short = Math.min(width, height)

  if (effects.focus) {
    shared = true
    const { strength, style, at, angle, size } = effects.focus
    const [cx, cy] = [at[0] * width, at[1] * height]
    const reach = Math.hypot(width, height)
    const sharp = (size * short) / 2
    const fade = (style === 'band' ? 0.22 : 0.35) * short
    const stop = (offset: number, colour: string) =>
      el('stop', { offset: fmt(Math.min(1, Math.max(0, offset))), 'stop-color': colour })
    if (style === 'band') {
      const t = (angle * Math.PI) / 180
      const [nx, ny] = [-Math.sin(t) * reach, Math.cos(t) * reach]
      const o = (d: number) => 0.5 + d / (2 * reach)
      defs.push(
        el(
          'linearGradient',
          {
            id: 'molnar-focus-shape',
            gradientUnits: 'userSpaceOnUse',
            x1: cx - nx,
            y1: cy - ny,
            x2: cx + nx,
            y2: cy + ny,
          },
          [
            stop(o(-sharp - fade), '#fff'),
            stop(o(-sharp), '#000'),
            stop(o(sharp), '#000'),
            stop(o(sharp + fade), '#fff'),
          ],
        ),
      )
    } else {
      defs.push(
        el(
          'radialGradient',
          { id: 'molnar-focus-shape', gradientUnits: 'userSpaceOnUse', cx, cy, r: reach },
          [stop(sharp / reach, '#000'), stop((sharp + fade) / reach, '#fff')],
        ),
      )
    }
    defs.push(
      el(
        'mask',
        { id: 'molnar-focus-mask', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width, height },
        [el('rect', { width, height, fill: 'url(#molnar-focus-shape)' })],
      ),
      // The blurred copy sits on a flood of the background, so its edges stay opaque. The region
      // reaches past the canvas so the blur draws on artwork beyond the edge, not on nothing.
      el(
        'filter',
        { id: 'molnar-focus-blur', filterUnits: 'userSpaceOnUse', ...bleed(width, height) },
        [
          el('feFlood', { 'flood-color': palette.background, result: 'ground' }),
          el('feGaussianBlur', {
            in: 'SourceGraphic',
            stdDeviation: (strength * 6 * short) / 630,
            result: 'blur',
          }),
          el('feMerge', {}, [
            el('feMergeNode', { in: 'ground' }),
            el('feMergeNode', { in: 'blur' }),
          ]),
        ],
      ),
    )
    overlays.push(
      el('use', {
        href: '#molnar-art',
        filter: 'url(#molnar-focus-blur)',
        mask: 'url(#molnar-focus-mask)',
      }),
    )
  }

  if (effects.light) {
    const { strength, angle } = effects.light
    const t = (angle * Math.PI) / 180
    const [dx, dy] = [Math.sin(t), -Math.cos(t)]
    const reach = Math.abs((width / 2) * dx) + Math.abs((height / 2) * dy)
    const [cx, cy] = [width / 2, height / 2]
    defs.push(
      el(
        'linearGradient',
        {
          id: 'molnar-light',
          gradientUnits: 'userSpaceOnUse',
          x1: cx + dx * reach,
          y1: cy + dy * reach,
          x2: cx - dx * reach,
          y2: cy - dy * reach,
        },
        [
          el('stop', {
            offset: 0,
            'stop-color': palette.ink,
            'stop-opacity': fmt(0.12 * strength),
          }),
          el('stop', { offset: 0.4, 'stop-color': palette.ink, 'stop-opacity': 0 }),
          el('stop', {
            offset: 1,
            'stop-color': palette.background,
            'stop-opacity': fmt(0.8 * strength),
          }),
        ],
      ),
    )
    overlays.push(el('rect', { width, height, fill: 'url(#molnar-light)' }))
  }

  if (effects.vignette) {
    const opacity = 0.95 * effects.vignette.strength
    defs.push(
      el('radialGradient', { id: 'molnar-vignette', cx: 0.5, cy: 0.5, r: 0.75 }, [
        el('stop', { offset: 0.45, 'stop-color': palette.background, 'stop-opacity': 0 }),
        el('stop', { offset: 1, 'stop-color': palette.background, 'stop-opacity': fmt(opacity) }),
      ]),
    )
    overlays.push(el('rect', { width, height, fill: 'url(#molnar-vignette)' }))
  }

  if (effects.grain) {
    const gain = 1.1 * effects.grain.strength
    const seed = createRng(ctx.seed).fork('grain').int(1, 99_999)
    // Noise above the midpoint lightens in the ink colour, noise below darkens in the ground.
    const tint = (colour: string, sign: 1 | -1, result: string) => {
      const [r, g, b] = rgb(colour)
      return el('feColorMatrix', {
        in: 'noise',
        type: 'matrix',
        values: [
          `0 0 0 0 ${fmt(r)}`,
          `0 0 0 0 ${fmt(g)}`,
          `0 0 0 0 ${fmt(b)}`,
          `${fmt(sign * gain)} 0 0 0 ${fmt(-sign * gain * 0.5)}`,
        ].join(' '),
        result,
      })
    }
    defs.push(
      el(
        'filter',
        {
          id: 'molnar-grain',
          filterUnits: 'userSpaceOnUse',
          x: 0,
          y: 0,
          width,
          height,
          'color-interpolation-filters': 'sRGB',
        },
        [
          el('feTurbulence', {
            type: 'fractalNoise',
            baseFrequency: 0.75,
            numOctaves: 2,
            seed,
            result: 'noise',
          }),
          tint(palette.ink, 1, 'light'),
          tint(palette.background, -1, 'dark'),
          el('feMerge', {}, [
            el('feMergeNode', { in: 'dark' }),
            el('feMergeNode', { in: 'light' }),
          ]),
        ],
      ),
    )
    overlays.push(el('rect', { width, height, filter: 'url(#molnar-grain)' }))
  }

  let glow: string | undefined
  if (effects.glow) {
    const { strength } = effects.glow
    // Screen brightens light lines on a dark ground; multiply darkens dark lines on a light one.
    const dark = luminance(palette.background) < 0.5
    const slope = fmt(0.25 + 0.75 * strength)
    const intercept = dark ? 0 : fmt(0.75 - 0.75 * strength)
    const channel = (name: string) => el(name, { type: 'linear', slope, intercept })
    glow = 'url(#molnar-glow)'
    defs.push(
      el(
        'filter',
        {
          id: 'molnar-glow',
          filterUnits: 'userSpaceOnUse',
          ...bleed(width, height),
          'color-interpolation-filters': 'sRGB',
        },
        [
          el('feGaussianBlur', {
            in: 'SourceGraphic',
            stdDeviation: ((2 + 4 * strength) * short) / 630,
            result: 'blur',
          }),
          el('feComponentTransfer', { in: 'blur', result: 'bloom' }, [
            channel('feFuncR'),
            channel('feFuncG'),
            channel('feFuncB'),
          ]),
          el('feBlend', { in: 'SourceGraphic', in2: 'bloom', mode: dark ? 'screen' : 'multiply' }),
        ],
      ),
    )
  }

  if (ctx.watermark) overlays.push(watermarkElement(ctx.watermark, width, height))

  if (defs.length === 0 && overlays.length === 0 && !shared) return svg
  const match = /^(\s*<svg\b[^>]*>)([\s\S]*)(<\/svg>\s*)$/.exec(svg)
  if (!match) throw new GenerationError('cannot apply effects: the drawing is not an SVG document')
  const [, open, inner, close] = match as unknown as [string, string, string, string]
  const art =
    shared || glow
      ? el('g', { id: shared ? 'molnar-art' : undefined, filter: glow }, [inner])
      : inner
  return `${open}${el('defs', {}, defs)}${art}${overlays.join('')}${close}`
}
