import assert from 'node:assert/strict'
import { test } from 'node:test'
import { palettes } from '../src/lib/palette.ts'
import { drawingPalette, resolvePalette } from '../src/core/render.ts'
import { molnar } from './helpers.ts'

/** WCAG relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

test('there are palettes beyond Faro’s own', () => {
  assert.deepEqual(Object.keys(palettes), ['faro', 'paper', 'blueprint', 'mono', 'ember'])
})

for (const name of Object.keys(palettes)) {
  test(`${name}: lines and the accent stand out from the ground, inverted or not`, () => {
    for (const invert of [false, true]) {
      const { background, ink, accent } = drawingPalette(resolvePalette(name), invert)
      const label = `${name}${invert ? ' inverted' : ''}`
      assert.ok(contrast(ink, background) >= 4.5, `${label}: ink on background`)
      // faro's inverted accent is a faint gold (about 2:1); changing it would redraw existing
      // inverted Faro images, so it is held to a lower bar.
      const minimum = label === 'faro inverted' ? 1.9 : 3
      assert.ok(contrast(accent, background) >= minimum, `${label}: accent on background`)
      assert.notEqual(accent, ink, `${label}: accent is not the ink`)
    }
  })
}

test('the palette flag lists every palette', () => {
  const result = molnar(['generate', '--help'])
  assert.match(result.stdout.replace(/\s+/g, ' '), /faro, paper, blueprint, mono, ember/)
})
