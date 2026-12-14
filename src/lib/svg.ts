/** Small, deterministic SVG string builders. Attribute order is insertion order. */

export type Point = readonly [number, number]
export type AttrValue = string | number | undefined
export type Attrs = Record<string, AttrValue>

/** Formats a number with at most two decimals, so output is stable and compact. */
export function fmt(n: number): string {
  if (!Number.isFinite(n)) throw new Error(`cannot write ${n} into SVG`)
  const rounded = Math.round(n * 100) / 100
  return Object.is(rounded, -0) ? '0' : String(rounded)
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function attrs(values: Attrs): string {
  let out = ''
  for (const [name, value] of Object.entries(values)) {
    if (value === undefined) continue
    out += ` ${name}="${typeof value === 'number' ? fmt(value) : escapeXml(value)}"`
  }
  return out
}

/** One element. Children are already-serialised strings; none makes it self-closing. */
export function el(name: string, values: Attrs = {}, children: readonly string[] = []): string {
  if (children.length === 0) return `<${name}${attrs(values)}/>`
  return `<${name}${attrs(values)}>${children.join('')}</${name}>`
}

/** Path data for an open polyline. */
export function polyline(points: readonly Point[]): string {
  let d = ''
  points.forEach(([x, y], i) => {
    d += `${i === 0 ? 'M' : 'L'}${fmt(x)} ${fmt(y)}`
  })
  return d
}

/** A complete standalone SVG document. */
export function svgDocument(width: number, height: number, children: readonly string[]): string {
  const root = el(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      width,
      height,
      viewBox: `0 0 ${fmt(width)} ${fmt(height)}`,
    },
    children,
  )
  return `${root}\n`
}

/** Path data for a closed polygon. */
export function polygon(points: readonly Point[]): string {
  return points.length === 0 ? '' : `${polyline(points)}Z`
}
