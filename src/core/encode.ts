import sharp from 'sharp'
import { GenerationError } from './errors.ts'
import type { Format } from './params.ts'

/** SVG user units are CSS pixels, which librsvg renders at 72 dpi by default. */
const BASE_DENSITY = 72

/**
 * Encodes an SVG document as the requested format. Raster output is rendered at `scale` times
 * the SVG's size for high-density screens, stripped of metadata and compressed for the web:
 * palette-quantised PNG (line art on flat colour suits it well) and lossy WebP.
 */
export async function encode(svg: string, format: Format, scale: number): Promise<Buffer> {
  if (format === 'svg') return Buffer.from(svg)
  try {
    const image = sharp(Buffer.from(svg), { density: BASE_DENSITY * scale })
    if (format === 'png') {
      return await image
        .png({ palette: true, quality: 90, effort: 10, compressionLevel: 9 })
        .toBuffer()
    }
    return await image.webp({ quality: 82, effort: 6, smartSubsample: true }).toBuffer()
  } catch (error) {
    throw new GenerationError(`could not encode ${format}`, { cause: error })
  }
}
