import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { z } from 'zod'
import { el } from '../lib/svg.ts'
import { UsageError } from './errors.ts'

export const watermarkPositions = ['bottom-right', 'bottom-left', 'top-right', 'top-left'] as const

const settings = z
  .object({
    /** An SVG file, relative to the config file or the working folder. */
    src: z.string().min(1),
    position: z.enum(watermarkPositions).default('bottom-right'),
    /** Width as a share of the image's width. */
    width: z.number().min(0.01).max(0.5).default(0.09),
    opacity: z.number().min(0).max(1).default(0.35),
    /** Gap to the nearest edges, as a share of the image's short side. */
    margin: z.number().min(0).max(0.25).default(0.03),
  })
  .strict()

/** A file path, settings, or `false` to turn off a watermark set in the config's defaults. */
export const watermarkSchema = z.union([
  z.literal(false),
  z
    .string()
    .min(1)
    .transform((src) => ({ src }))
    .pipe(settings),
  settings,
])

export type WatermarkSettings = z.output<typeof settings>

export interface ResolvedWatermark extends WatermarkSettings {
  /** Of the file's bytes, so a changed file changes the image's fingerprint. */
  sha256: string
  /** The file itself: drawn into the image, but not recorded in the sidecar. */
  svg: string
}

const viewBox =
  /<svg\b[^>]*?\sviewBox="\s*([-\d.e]+)[\s,]+([-\d.e]+)[\s,]+([-\d.e]+)[\s,]+([-\d.e]+)\s*"/

/** Reads the watermark's SVG file, relative to `cwd`. */
export async function loadWatermark(
  watermark: WatermarkSettings,
  cwd: string,
): Promise<ResolvedWatermark> {
  const path = resolve(cwd, watermark.src)
  let svg: string
  try {
    svg = await readFile(path, 'utf8')
  } catch {
    throw new UsageError(`watermark: cannot read ${path}`)
  }
  const box = viewBox.exec(svg)
  if (!box || !(Number(box[3]) > 0 && Number(box[4]) > 0)) {
    throw new UsageError(
      `watermark: ${path} needs a viewBox with a width and height on its <svg> element, so molnar knows its proportions`,
    )
  }
  return { ...watermark, sha256: createHash('sha256').update(svg).digest('hex'), svg }
}

/** The watermark as an `<image>` in the given corner of a width × height canvas. */
export function watermarkElement(
  watermark: ResolvedWatermark,
  width: number,
  height: number,
): string {
  const box = viewBox.exec(watermark.svg)!
  const [w, h] = [Number(box[3]), Number(box[4])]
  const markWidth = watermark.width * width
  const markHeight = (markWidth * h) / w
  const margin = watermark.margin * Math.min(width, height)
  const [vertical, horizontal] = watermark.position.split('-')
  return el('image', {
    href: `data:image/svg+xml;base64,${Buffer.from(watermark.svg).toString('base64')}`,
    x: horizontal === 'right' ? width - margin - markWidth : margin,
    y: vertical === 'bottom' ? height - margin - markHeight : margin,
    width: markWidth,
    height: markHeight,
    opacity: watermark.opacity,
  })
}
