import { createHash } from 'node:crypto'
import type { Format } from './params.ts'
import type { ResolvedSpec } from './render.ts'

/** Bump when encoder settings change, so existing rasters are re-encoded. */
export const ENCODER_VERSION = 1

export interface FileRecord {
  /** Relative to the sidecar. */
  path: string
  sha256: string
  bytes: number
}

/** The sidecar written next to each image: enough to reproduce it exactly. */
export interface Metadata {
  generator: string
  algorithm: { id: string; version: number }
  fingerprint: string
  spec: RecordedSpec
  files: Partial<Record<Format, FileRecord>>
}

export function sha256(data: string | Buffer): string {
  return createHash('sha256').update(data).digest('hex')
}

/** JSON with object keys sorted, so equal values always serialise identically. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v,
  )
}

/** A resolved spec as the sidecar records it: the watermark by path and hash, not its contents. */
export type RecordedSpec = Omit<ResolvedSpec, 'watermark'> & {
  watermark?: Omit<NonNullable<ResolvedSpec['watermark']>, 'svg'>
}

export function recordedSpec(spec: ResolvedSpec): RecordedSpec {
  if (!spec.watermark) return spec
  const { svg: _svg, ...watermark } = spec.watermark
  return { ...spec, watermark }
}

/** Identifies everything that affects the pixels: algorithm version, encoder and parameters. */
export function fingerprint(
  spec: ResolvedSpec,
  algorithm: { id: string; version: number },
): string {
  // The algorithm is identified by id and version, not by how it was referenced.
  const {
    formats: _formats,
    out: _out,
    name: _name,
    algorithm: _reference,
    ...inputs
  } = recordedSpec(spec)
  return sha256(
    canonicalJson({
      algorithm: { id: algorithm.id, version: algorithm.version },
      encoder: ENCODER_VERSION,
      inputs,
    }),
  )
}
