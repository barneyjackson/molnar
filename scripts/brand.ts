// Draws molnar's wordmark: "molnar" in IBM Plex Mono Medium, outlined so it needs no font to
// render. The SVGs sign molnar's own example images as a watermark, and serve anywhere else the
// name appears. Run `pnpm brand` after changing the font or colours; a test fails while the
// committed files are out of date.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import opentype, { type Font } from 'opentype.js'

const FONT = 'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff'
/** Font size the outline is drawn at: coordinates are hundredths of an em. */
const SIZE = 100

/** For dark grounds (faro, blueprint, mono, ember) and light ones (paper). */
const COLOURS = { light: '#fafafa', dark: '#1f1d1a' }

export function loadFont(file = FONT): Font {
  const data = readFileSync(file)
  return opentype.parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength))
}

const round = (n: number) => Math.round(n * 100) / 100

/** The wordmark's outline, moved so its glyphs start at the origin. */
export function wordmark(font: Font): { width: number; height: number; d: string } {
  const box = font.getPath('molnar', 0, 0, SIZE).getBoundingBox()
  const d = font.getPath('molnar', -box.x1, -box.y1, SIZE).toPathData(2)
  return { width: round(box.x2 - box.x1), height: round(box.y2 - box.y1), d }
}

/** Every generated file, keyed by its path in the repo. */
export function brandFiles(font: Font): Record<string, string> {
  const { width, height, d } = wordmark(font)
  return Object.fromEntries(
    Object.entries(COLOURS).map(([name, fill]) => [
      `docs/brand/molnar-${name}.svg`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><path fill="${fill}" d="${d}"/></svg>\n`,
    ]),
  )
}

if (import.meta.main) {
  for (const [file, content] of Object.entries(brandFiles(loadFont()))) {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, content)
    console.log(`wrote ${file}`)
  }
}
