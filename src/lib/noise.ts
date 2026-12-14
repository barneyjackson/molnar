import { createNoise2D } from 'simplex-noise'
import type { Rng } from './rng.ts'

/** Seeded 2D simplex noise, returning values in [-1, 1]. */
export type Noise2D = (x: number, y: number) => number

export function createNoise(rng: Rng): Noise2D {
  return createNoise2D(rng.next)
}

export interface FbmOptions {
  octaves?: number
  lacunarity?: number
  gain?: number
}

/** Fractal Brownian motion: layered octaves of noise, normalised back to [-1, 1]. */
export function fbm(noise: Noise2D, x: number, y: number, options: FbmOptions = {}): number {
  const { octaves = 4, lacunarity = 2, gain = 0.5 } = options
  let sum = 0
  let amplitude = 1
  let frequency = 1
  let total = 0
  for (let i = 0; i < octaves; i++) {
    sum += amplitude * noise(x * frequency, y * frequency)
    total += amplitude
    amplitude *= gain
    frequency *= lacunarity
  }
  return sum / total
}
