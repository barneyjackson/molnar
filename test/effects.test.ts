import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import sharp from 'sharp'
import { flow } from '../src/algorithms/flow/index.ts'
import { parseEffects } from '../src/cli/commands/generate.ts'
import { defineAlgorithm } from '../src/core/algorithm.ts'
import { finish, resolveEffects } from '../src/core/effects.ts'
import { UsageError } from '../src/core/errors.ts'
import { parseImageSpec, type ImageSpecInput } from '../src/core/params.ts'
import type { AnyAlgorithm } from '../src/core/registry.ts'
import { renderSvg } from '../src/core/render.ts'
import { el, svgDocument } from '../src/lib/svg.ts'
import { molnar, tempDir } from './helpers.ts'

const plain = defineAlgorithm({
  id: 'plain',
  version: 1,
  description: 'A line on a background.',
  motifs: ['plain'],
  render: ({ width, height, palette }) =>
    svgDocument(width, height, [
      el('rect', { width, height, fill: palette.background }),
      el('path', { d: `M0 ${height / 2}L${width} ${height / 2}`, stroke: palette.ink }),
    ]),
})

const render = (input: Partial<ImageSpecInput>) =>
  renderSvg(parseImageSpec({ slug: 'effects', ...input }), plain)

const resolve = (effects: ImageSpecInput['effects'], algorithm: AnyAlgorithm = plain) =>
  resolveEffects(parseImageSpec({ slug: 'effects', effects }).effects, 'effects', algorithm)

test('without effects the artwork is left exactly as drawn', async () => {
  assert.doesNotMatch(await render({}), /molnar-|<defs/)
})

test('effects are switched on by name, by strength or with settings', () => {
  assert.deepEqual(resolve({ vignette: true }), { vignette: { strength: 0.5 } })
  assert.deepEqual(resolve({ vignette: 0.8 }), { vignette: { strength: 0.8 } })
  assert.deepEqual(resolve({ vignette: { strength: 0.3 } }), { vignette: { strength: 0.3 } })
  assert.deepEqual(resolve({ vignette: false }), {})
})

test('effect settings are validated', () => {
  assert.throws(() => resolve({ vignette: 2 }), /effects\.vignette/)
  assert.throws(() => resolve({ sparkle: true } as never), UsageError)
})

test('the command line takes effects by name, strength and setting', () => {
  assert.deepEqual(parseEffects(['vignette', 'focus=0.7', 'focus.style=point']), {
    vignette: true,
    focus: { strength: 0.7, style: 'point' },
  })
  assert.throws(() => parseEffects(['=1']), UsageError)
})

test('a vignette fades the edges into the background', async () => {
  const svg = await render({ effects: { vignette: 0.6 } })
  assert.match(svg, /<radialGradient id="molnar-vignette"/)
  assert.match(svg, /stop-color="#0d0d10" stop-opacity="0\.57"/)
  assert.match(svg, /<rect width="1200" height="630" fill="url\(#molnar-vignette\)"\/><\/svg>\s*$/)
})

test('finishing refuses a document that is not an SVG', () => {
  assert.throws(() =>
    finish(
      '<html></html>',
      { vignette: { strength: 0.5 } },
      {
        width: 10,
        height: 10,
        seed: 's',
        palette: { background: '#000000', ink: '#ffffff', accent: '#ffff00' },
      },
    ),
  )
})

test('effects are recorded in the sidecar and rendered to every format', async () => {
  const dir = tempDir()
  const result = molnar([
    'generate',
    'fx',
    '-f',
    'svg,png',
    '--scale',
    '0.5',
    '-e',
    'vignette=0.9',
    '-o',
    dir,
  ])
  assert.equal(result.status, 0, result.stderr)
  const meta = JSON.parse(readFileSync(join(dir, 'fx.molnar.json'), 'utf8'))
  assert.deepEqual(meta.spec.effects, { vignette: { strength: 0.9 } })
  const { width } = await sharp(join(dir, 'fx.png')).metadata()
  assert.equal(width, 600)
})

test('focus keeps a band sharp and blurs the rest, placed by the seed unless set', () => {
  const focus = resolve({ focus: true }).focus
  assert.ok(focus)
  assert.equal(focus.style, 'band')
  assert.equal(focus.strength, 0.5)
  assert.ok(focus.at[1] >= 0.3 && focus.at[1] <= 0.7)
  assert.deepEqual(resolve({ focus: true }).focus, focus)
  assert.deepEqual(resolve({ focus: { at: [0.2, 0.8], angle: 10, size: 0.5 } }).focus, {
    strength: 0.5,
    style: 'band',
    at: [0.2, 0.8],
    angle: 10,
    size: 0.5,
  })
})

test('focus blurs a copy of the artwork through a gradient mask', async () => {
  const band = await render({ effects: { focus: 0.5 } })
  assert.match(band, /<g id="molnar-art">/)
  assert.match(band, /<feGaussianBlur in="SourceGraphic" stdDeviation="3"/)
  assert.match(band, /<linearGradient id="molnar-focus-shape"/)
  assert.match(
    band,
    /<use href="#molnar-art" filter="url\(#molnar-focus-blur\)" mask="url\(#molnar-focus-mask\)"\/>/,
  )
  const point = await render({ effects: { focus: { style: 'point' } } })
  assert.match(point, /<radialGradient id="molnar-focus-shape"/)
})

test('grain is seeded noise, the same for an image every time and different between images', async () => {
  const seedOf = (svg: string) => /<feTurbulence [^>]*seed="(\d+)"/.exec(svg)?.[1]
  const a = await render({ effects: { grain: 0.5 } })
  assert.match(a, /<rect width="1200" height="630" filter="url\(#molnar-grain\)"\/>/)
  assert.equal(seedOf(a), seedOf(await render({ effects: { grain: 0.5 } })))
  assert.notEqual(seedOf(a), seedOf(await render({ seed: 'other', effects: { grain: 0.5 } })))
})

test('glow blooms light lines on dark grounds and darkens ink on light ones', async () => {
  const dark = await render({ effects: { glow: 0.5 } })
  assert.match(dark, /<g filter="url\(#molnar-glow\)">/)
  assert.match(dark, /<feBlend in="SourceGraphic" in2="bloom" mode="screen"\/>/)
  const light = await render({ invert: true, effects: { glow: 0.5 } })
  assert.match(light, /mode="multiply"/)
})

test('glow and focus share one copy of the artwork', async () => {
  const svg = await render({ effects: { glow: 0.5, focus: 0.5 } })
  assert.match(svg, /<g id="molnar-art" filter="url\(#molnar-glow\)">/)
})

test('light falls across the image from a direction chosen by the seed unless set', async () => {
  const light = resolve({ light: true }).light
  assert.ok(light && light.angle >= -60 && light.angle <= 60)
  assert.deepEqual(resolve({ light: { angle: 135 } }).light, { strength: 0.5, angle: 135 })
  const svg = await render({ effects: { light: 0.5 } })
  assert.match(svg, /<linearGradient id="molnar-light"/)
  assert.match(svg, /fill="url\(#molnar-light\)"/)
})

test('drawing effects are refused by algorithms that do not support them', () => {
  assert.throws(
    () => resolve({ perspective: true }),
    /effects\.perspective: plain does not support this effect/,
  )
  assert.deepEqual(resolve({ perspective: 0.4, pressure: true }, flow), {
    perspective: { strength: 0.4 },
    pressure: { strength: 0.5 },
  })
})

test('drawing effects reach the algorithm and change the drawing', async () => {
  const spec = (effects: ImageSpecInput['effects']) =>
    parseImageSpec({ slug: 'drawn', motif: 'default', density: 0.1, effects })
  const flat = await renderSvg(spec({}), flow)
  const tilted = await renderSvg(spec({ perspective: 0.6 }), flow)
  const pressed = await renderSvg(spec({ pressure: 0.8 }), flow)
  assert.notEqual(tilted, flat)
  const paths = (svg: string) => svg.match(/<path /g)?.length ?? 0
  assert.ok(paths(pressed) > paths(flat), 'pen skips split lines into more strokes')
  assert.doesNotMatch(tilted, /molnar-/)
})
