# molnar

Deterministic procedural artwork for article hero images and social preview cards.

Give it a slug and it draws the same picture every time. No stock photos, no image services, no generative AI. Named after [Vera Molnár](https://en.wikipedia.org/wiki/Vera_Moln%C3%A1r), who was drawing with algorithms and a plotter in the 1960s.

The built-in algorithm, `flow`, draws Faro's visual style: thousands of fine lines traced through a flow field, crowding into dense strands and opening into gaps, like a pen plotter working a page. A thread or two is picked out in the accent colour. You can bring your own algorithm without touching molnar's code.

- **Deterministic.** The same parameters and algorithm version produce the same SVG, byte for byte.
- **Idempotent.** Re-running leaves unchanged files alone, so generated images can live in git.
- **Reproducible.** Each image gets a sidecar recording everything needed to draw it again.
- **SVG first.** PNG and WebP are rendered from the SVG with [sharp](https://sharp.pixelplumbing.com/), at 2× density by default.

## Install

```bash
pnpm add -D molnar
```

Requires Node 22.18 or later.

## Generate one image

```bash
pnpm molnar generate why-cron-jobs-fail-silently
```

```
written   why-cron-jobs-fail-silently.png
written   why-cron-jobs-fail-silently.molnar.json
```

Pick the folder with `-o` and, if the slug won't do, the file name with `-n`:

```bash
pnpm molnar generate why-cron-jobs-fail-silently -o public/og -n cron -f png,webp
```

The slug is the seed, so the same article always gets the same picture. Run it again and both files are reported as `unchanged`.

| Option                        | Default       | Meaning                                                                            |
| ----------------------------- | ------------- | ---------------------------------------------------------------------------------- |
| `--seed <seed>`               | the slug      | Seed string. Set it to keep a picture when renaming a slug.                        |
| `-a, --algorithm <name>`      | `flow`        | Built-in name, file path or package. Pin a version with `name@1`.                  |
| `-m, --motif <motif>`         | the first     | Variant of the algorithm, or `any` to let the seed pick. See [Motifs](#motifs).    |
| `-d, --density <0-1>`         | `0.5`         | How many lines are drawn.                                                          |
| `-W, --width`, `-H, --height` | `1200`, `630` | Artwork size in CSS pixels. 1200 × 630 suits Open Graph cards.                     |
| `-f, --format <list>`         | `png`         | Comma-separated: `svg`, `png`, `webp`.                                             |
| `--scale <n>`                 | `2`           | Pixel density of PNG and WebP. `2` renders 1200 × 630 at 2400 × 1260.              |
| `-o, --out <dir>`             | `.`           | Folder to write into, created if missing. May use `{slug}` and `{algorithm}`.      |
| `-n, --name <name>`           | `{slug}`      | File name without an extension. molnar adds one per format.                        |
| `-p, --palette <name>`        | `faro`        | Named palette.                                                                     |
| `--accent <hex>`              |               | Replace the palette's accent colour.                                               |
| `-i, --invert`                |               | Swap background and ink: dark lines on a light ground.                             |
| `--watermark <file>`          |               | SVG drawn small and faint in the bottom-right corner. See [Watermark](#watermark). |
| `-e, --effect <name[=0-1]>`   |               | Effect to apply, optionally with a strength. See [Effects](#effects). Repeatable.  |
| `--option <key=value>`        |               | Algorithm-specific option. Repeatable.                                             |
| `--force`                     |               | Rewrite files even when nothing changed.                                           |

molnar draws no text. Article titles belong in your HTML and metadata.

### Motifs

`flow` has four variants, and draws `default` unless told otherwise. With `--motif any`, the seed picks one of the four, so a collection varies on its own while each image stays the same.

| Motif         | Picture                                                             |
| ------------- | ------------------------------------------------------------------- |
| `default`     | One slow current. Long sweeping lines that crowd and part.          |
| `branching`   | Strands that braid, merge and split, like tributaries.              |
| `interrupted` | The flow is severed into two or three sub-flows that almost touch.  |
| `connected`   | Turbulent on the left, settling into one calm current on the right. |

`--option threads=<0-12>` sets how many lines are picked out in the accent colour (default 2).

### Effects

Effects are off unless you ask for them. Each takes a strength from 0 to 1 (default 0.5), and some take settings.

```bash
pnpm molnar generate hello -e vignette                    # default strength
pnpm molnar generate hello -e focus=0.8 -e focus.style=point
pnpm molnar generate hello -e perspective=1 -e focus=0.7 -e 'focus.at=[0.5,0.75]' -e grain=0.3
```

| Effect        | What it does                                                                | Settings                                                                                          |
| ------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `vignette`    | Edges fade into the background.                                             |                                                                                                   |
| `focus`       | Depth of field: a band (tilt-shift) or a point stays sharp, the rest blurs. | `style`: `band` or `point`. `at`: `[x, y]` as fractions. `angle`: band tilt. `size`: sharp width. |
| `light`       | Light falls across the picture from one side.                               | `angle`: where it comes from, in degrees clockwise from the top.                                  |
| `glow`        | Lines bloom: halos on a dark ground, ink bleed on a light one.              |                                                                                                   |
| `grain`       | Fine seeded film grain.                                                     |                                                                                                   |
| `perspective` | The drawing lies on a plane tilted away from you. Lines thin with distance. |                                                                                                   |
| `pressure`    | Pen pressure: weight and ink wander, and the pen skips now and then.        |                                                                                                   |

Settings you leave out, such as where the focus band sits, are chosen by the seed and recorded in the sidecar. The first five finish the drawing and work with any algorithm. `perspective` and `pressure` change how lines are drawn, so they need an algorithm that supports them; `molnar algorithms` lists which do.

Blur, glow and grain add work and bytes. An image with every effect takes several seconds at 2×, and grain in particular makes PNG and WebP files larger.

### Watermark

`--watermark faro-sh.svg` draws an SVG small and faint in a corner, over the artwork and every effect, so an image carries your name wherever it ends up. The file needs a `viewBox`, which sets its proportions. In a config, it takes settings:

```yaml
watermark:
  src: brand/faro-sh-light.svg # relative to the config file
  position: bottom-right # or bottom-left, top-right, top-left
  width: 0.09 # share of the image width
  opacity: 0.35
  margin: 0.03 # share of the short side, from each edge
```

`watermark: false` on one image turns off a watermark set in `defaults`. The sidecar records the file's path and a hash of its contents, so replacing the file regenerates every image that uses it. The watermark keeps its own colours, so pick a light or dark version to suit the palette.

## Generate a collection

List the images in `molnar.config.yaml` (or `.yml`, or `.json`) and run `molnar batch`:

```yaml
algorithms: # optional: extra algorithms by name, relative to this file
  squares: ./algorithms/molnar-squares.ts

defaults: # applied to every image
  out: src/articles/{slug}
  name: hero
  formats: [png]

images:
  - slug: why-cron-jobs-fail-silently
    motif: interrupted
  - slug: choosing-a-job-queue
    motif: branching
    invert: true
    effects:
      focus: { style: point, strength: 0.7 }
  - slug: wiring-up-the-pipeline
    motif: connected
    palette:
      accent: '#4fb0de'
  - slug: order-and-disorder
    algorithm: squares
    options:
      columns: 8
```

```bash
pnpm molnar batch              # finds molnar.config.yaml in the working directory
pnpm molnar batch path/to/images.json
```

Each image accepts every option from the table above in its long form (`formats`, `out`, `palette`, `invert`, `effects`, `options`, ...). Image values override `defaults`. `palette`, `effects` and `options` merge one level deep. Paths, including `out`, are relative to the config file.

### Discover images instead of listing them

When every article lives in its own folder, let molnar find them. `discover` takes a glob, relative to the config file. Each match becomes an image named after the folder that holds it:

```yaml
discover: articles/*/index.md

defaults:
  out: articles/{slug}
  name: hero

images: # optional: overrides for discovered images, matched by slug
  - slug: why-cron-jobs-fail-silently
    motif: interrupted
```

A new article folder gets its image on the next `molnar batch`, and existing ones report `unchanged`. Images listed under `images` that no folder matches are still generated. A folder name that can't be a slug is an error that names the path.

molnar validates the whole config before it draws anything, and reports every problem along with the image's position, for example `images.2.density: Too big: expected number to be <=1`.

`molnar algorithms [-c molnar.config.yaml]` lists the available algorithms with their versions and motifs.

## Output and metadata

Next to each image, molnar writes a sidecar with the same name and a `.molnar.json` extension. `-o articles/my-post -n hero -f png,webp` writes `hero.png`, `hero.webp` and `hero.molnar.json` into `articles/my-post`.

```json
{
  "generator": "molnar 0.1.0",
  "algorithm": { "id": "flow", "version": 1 },
  "fingerprint": "5aaa21cb…",
  "spec": {
    "slug": "hello-world",
    "seed": "hello-world",
    "motif": "branching",
    "density": 0.5,
    "...": "..."
  },
  "files": { "png": { "path": "hello-world.png", "sha256": "…", "bytes": 91256 } }
}
```

`spec` holds every resolved parameter, including defaults, the full palette and the algorithm's options, so you can paste it into a config to reproduce the image. The fingerprint covers the algorithm id and version, the encoder settings and those parameters. When the fingerprint matches and every file still matches its recorded hash, molnar skips the image without drawing it. Otherwise it renders, then writes only the files whose bytes changed.

SVG output depends only on the parameters, the algorithm version and molnar's pinned dependencies. Raster output also depends on the sharp and libvips build, so PNG and WebP bytes can differ between platforms even when the SVG does not.

## Using it with Astro

molnar knows nothing about Astro. Generate images into the folders Astro already reads, before the build:

```json
{
  "scripts": {
    "images": "molnar batch",
    "build": "molnar batch -q && astro build"
  }
}
```

```yaml
# molnar.config.yaml
defaults:
  out: articles/{slug}
  name: hero
  formats: [png]
images:
  - slug: why-cron-jobs-fail-silently
    motif: interrupted
```

The article then references its hero image like any other: `hero: ./hero.png`. Astro's image pipeline resizes it and converts it to WebP. A 2× PNG gives it enough pixels for high-density screens. The images are deterministic and only rewritten when they change, so you can commit them and skip generating in CI.

## Bring your own algorithm

An algorithm is a module whose default export draws an SVG:

```ts
// algorithms/stripes.ts
import { defineAlgorithm, el, svgDocument } from 'molnar'

export default defineAlgorithm({
  id: 'stripes',
  version: 1,
  description: 'Seeded vertical stripes.',
  motifs: ['plain'],
  render: ({ width, height, rng, palette }) =>
    svgDocument(width, height, [
      el('rect', { width, height, fill: palette.background }),
      ...Array.from({ length: 12 }, () =>
        el('rect', { x: rng.float(0, width), width: 2, height, fill: palette.accent }),
      ),
    ]),
})
```

```bash
pnpm molnar generate hello --algorithm ./algorithms/stripes.ts
```

TypeScript files load directly, through Node's type stripping. Use only [erasable syntax](https://nodejs.org/api/typescript.html#type-stripping). [docs/algorithms.md](docs/algorithms.md) covers the interface, options, determinism rules, versioning and the utilities molnar exports. [examples/algorithms/molnar-squares.ts](examples/algorithms/molnar-squares.ts) is a complete example.

## From code

```ts
import { AlgorithmRegistry, flow, generateImage, parseImageSpec, renderSvg } from 'molnar'

const svg = await renderSvg(parseImageSpec({ slug: 'hello-world', motif: 'connected' }), flow)

const cwd = process.cwd()
await generateImage(parseImageSpec({ slug: 'hello-world', out: 'public/og' }), {
  registry: new AlgorithmRegistry(cwd),
  cwd,
})
```

## Development

```bash
pnpm install
pnpm molnar …      # run the CLI from the TypeScript sources, no build needed
pnpm test          # node --test, runs the TypeScript sources directly
pnpm test:golden   # refresh reference image hashes after an intended visual change
pnpm lint          # oxlint + prettier
pnpm typecheck
pnpm build         # compiles to dist/
```

The golden tests fail when an algorithm draws something different for the same inputs. If the change is intended, bump the algorithm's `version` first, so existing images are known to be stale, then refresh the hashes.

## Licence

MIT.
