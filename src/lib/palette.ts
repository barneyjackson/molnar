/** Colour roles an algorithm draws with. */
export interface Palette {
  /** Canvas fill. */
  background: string
  /** Line colour. */
  ink: string
  /** Used sparingly, to pick out a detail. */
  accent: string
}

export const paletteRoles = [
  'background',
  'ink',
  'accent',
] as const satisfies readonly (keyof Palette)[]

export interface NamedPalette extends Palette {
  /** Accent to use when the palette is inverted, if the normal one suits only one background. */
  invertedAccent?: string
}

export const palettes: Readonly<Record<string, NamedPalette>> = {
  /** Faro's colours: paper-white ink on near-black, with the beacon yellow as accent. */
  faro: {
    background: '#0d0d10',
    ink: '#e6e6e6',
    accent: '#ffd24a',
    invertedAccent: '#c9a331',
  },
}
