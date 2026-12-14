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
  /** Plotter ink on cream paper, with a red pen for the accent. */
  paper: {
    background: '#f3efe6',
    ink: '#1f1d1a',
    accent: '#c8452d',
    invertedAccent: '#e5674f',
  },
  /** Pale lines on deep blue, like a drawing office print. */
  blueprint: {
    background: '#0f2a4a',
    ink: '#d7e6f5',
    accent: '#7fd3ff',
    invertedAccent: '#1d6fb8',
  },
  /** Grey on black, with white picked out: no colour at all. */
  mono: {
    background: '#111111',
    ink: '#9a9a9a',
    accent: '#ffffff',
    invertedAccent: '#000000',
  },
  /** Warm lines on a burnt ground, with an orange glow for the accent. */
  ember: {
    background: '#1c120d',
    ink: '#e9c9a8',
    accent: '#ff7a2f',
    invertedAccent: '#b04a14',
  },
}
