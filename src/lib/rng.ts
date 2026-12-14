import { hash128 } from './hash.ts'

/** A seeded pseudo-random number generator. Every helper draws from the same stream. */
export interface Rng {
  /** The seed string this stream was created from. */
  readonly seed: string
  /** A float in [0, 1). */
  next: () => number
  /** A float in [min, max). */
  float(min: number, max: number): number
  /** An integer in [min, max], inclusive. */
  int(min: number, max: number): number
  /** True with probability `p`. */
  chance(p: number): boolean
  /** One element of a non-empty list. */
  pick<T>(items: readonly T[]): T
  /** A shuffled copy of a list. */
  shuffle<T>(items: readonly T[]): T[]
  /** A normally distributed value. */
  gaussian(mean?: number, deviation?: number): number
  /**
   * An independent stream derived from this one's seed and a label. It does not depend on how
   * much of the parent stream has been used, so adding draws to one layer of a drawing does not
   * change the others.
   */
  fork(label: string): Rng
}

/** sfc32 (Small Fast Counter), seeded from a 128-bit hash of the seed string. */
export function createRng(seed: string): Rng {
  let [a, b, c, d] = hash128(seed)
  const next = (): number => {
    a |= 0
    b |= 0
    c |= 0
    d |= 0
    const t = (((a + b) | 0) + d) | 0
    d = (d + 1) | 0
    a = b ^ (b >>> 9)
    b = (c + (c << 3)) | 0
    c = (c << 21) | (c >>> 11)
    c = (c + t) | 0
    return (t >>> 0) / 4294967296
  }
  // Discard the first outputs, which correlate with the seed.
  for (let i = 0; i < 12; i++) next()

  const rng: Rng = {
    seed,
    next,
    float: (min, max) => min + next() * (max - min),
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    chance: (p) => next() < p,
    pick: (items) => {
      if (items.length === 0) throw new Error('cannot pick from an empty list')
      return items[Math.floor(next() * items.length)] as (typeof items)[number]
    },
    shuffle: (items) => {
      const out = [...items]
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1))
        ;[out[i], out[j]] = [out[j] as (typeof out)[number], out[i] as (typeof out)[number]]
      }
      return out
    },
    gaussian: (mean = 0, deviation = 1) => {
      // Box–Muller; 1 - next() keeps the logarithm finite.
      const u = 1 - next()
      const v = next()
      return mean + deviation * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
    },
    fork: (label) => createRng(`${seed}/${label}`),
  }
  return rng
}
