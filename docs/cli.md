# Command line

molnar has three commands:

- `molnar generate <slug>` draws one image.
- `molnar batch [config]` draws every image in a config file. See [Collections](config.md).
- `molnar algorithms` lists the algorithms with their versions, motifs and drawing effects.

It exits 0 on success, 2 for a usage error (a bad flag, config or spec), and 1 when drawing or writing fails, or when `batch --check` finds a stale image. `--debug` prints stack traces.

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
| `-a, --algorithm <name>`      | `flow`        | `flow` or `squares`. Pin a version with `name@1`.                                  |
| `-m, --motif <motif>`         | the first     | Variant of the algorithm, or `any` to let the seed pick. See [Motifs](#motifs).    |
| `-d, --density <0-1>`         | `0.5`         | How many lines are drawn.                                                          |
| `-W, --width`, `-H, --height` | `1200`, `630` | Artwork size in CSS pixels. 1200 × 630 suits Open Graph cards.                     |
| `-f, --format <list>`         | `png`         | Comma-separated: `svg`, `png`, `webp`.                                             |
| `--scale <n>`                 | `2`           | Pixel density of PNG and WebP. `2` renders 1200 × 630 at 2400 × 1260.              |
| `-o, --out <dir>`             | `.`           | Folder to write into, created if missing. May use `{slug}` and `{algorithm}`.      |
| `-n, --name <name>`           | `{slug}`      | File name without an extension. molnar adds one per format.                        |
| `-p, --palette <name>`        | `faro`        | Named palette. See [Palettes](#palettes).                                          |
| `--accent <hex>`              |               | Replace the palette's accent colour.                                               |
| `-i, --invert`                |               | Swap background and ink: dark lines on a light ground.                             |
| `--watermark <file>`          |               | SVG drawn small and faint in the bottom-right corner. See [Watermark](#watermark). |
| `-e, --effect <name[=0-1]>`   |               | Effect to apply, optionally with a strength. See [Effects](#effects). Repeatable.  |
| `--option <key=value>`        |               | Algorithm-specific option. Repeatable.                                             |
| `--force`                     |               | Rewrite files even when nothing changed.                                           |

molnar draws no text. Article titles belong in your HTML and metadata.

### Palettes

| Palette     | Picture                                                                    |
| ----------- | -------------------------------------------------------------------------- |
| `faro`      | Paper-white lines on near-black, with a beacon-yellow accent. The default. |
| `paper`     | Plotter ink on cream paper, with a red pen for the accent.                 |
| `blueprint` | Pale lines on deep blue, like a drawing office print.                      |
| `mono`      | Grey on black, with white picked out.                                      |
| `ember`     | Warm lines on a burnt ground, with an orange accent.                       |

`--invert` swaps a palette's ground and lines, and switches to an accent made for the lighter ground. `--accent` replaces the accent; in a config, `palette: { base: paper, ink: '#333333' }` overrides any colour.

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

Effects are off unless you ask for them. There are two kinds:

- **Finishing effects** (`vignette`, `focus`, `light`, `glow`, `grain`) are laid over the finished drawing, so they work with any algorithm.
- **Drawing effects** (`perspective`, `pressure`) change how each line is drawn, so the algorithm has to support them. `flow` supports both and `squares` neither; `molnar algorithms` lists them.

| Effect        | Kind      | What it does                                                                  |
| ------------- | --------- | ----------------------------------------------------------------------------- |
| `vignette`    | finishing | Edges fade into the background, settling the eye on the middle.               |
| `focus`       | finishing | Depth of field: a band (tilt-shift) or a point stays sharp, the rest blurs.   |
| `light`       | finishing | Light falls across the picture, brighter on one side and dimmer on the other. |
| `glow`        | finishing | Lines bloom: halos on a dark ground, ink bleed on a light one.                |
| `grain`       | finishing | Fine seeded film grain over the whole picture.                                |
| `perspective` | drawing   | The drawing lies on a plane tilted away from you. Lines thin with distance.   |
| `pressure`    | drawing   | Pen pressure: weight and ink wander, and the pen skips now and then.          |

#### On the command line

`-e` (or `--effect`) switches one effect on. Repeat it for each effect, and for each setting:

| Form                 | Example                | Means                                                   |
| -------------------- | ---------------------- | ------------------------------------------------------- |
| `name`               | `-e vignette`          | On, at strength 0.5.                                    |
| `name=strength`      | `-e vignette=0.8`      | On, at a strength from 0 to 1. Higher is stronger.      |
| `name.setting=value` | `-e focus.style=point` | On, with that setting. Strength stays 0.5 unless given. |

```bash
pnpm molnar generate hello -e vignette
pnpm molnar generate hello -e focus=0.8 -e focus.style=point
pnpm molnar generate hello -e light=0.7 -e light.angle=-30 -e grain=0.2
pnpm molnar generate hello -e perspective=1 -e focus=0.7 -e 'focus.at=[0.5,0.75]'
```

Quote a value with brackets, such as `focus.at`, so the shell passes it through unchanged.

#### In a config

`effects` takes the same three forms:

```yaml
effects:
  vignette: true # on, at strength 0.5
  grain: 0.3 # on, at this strength
  focus: # on, with settings
    strength: 0.7
    style: point
    at: [0.5, 0.75]
  light: false # off, even if defaults turn it on
```

An image's effects merge with those in `defaults` one effect at a time. An image that sets `focus` replaces the default `focus` and its settings, and keeps every other default effect.

#### Settings

Only `focus` and `light` take settings besides `strength`:

| Setting       | Values                                                                      | When left out                                                               |
| ------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `focus.style` | `band` (tilt-shift) or `point`                                              | `band`                                                                      |
| `focus.at`    | `[x, y]`: the sharp region's centre, as fractions 0–1                       | For a band, x is 0.5 and the seed picks y; for a point, the seed picks both |
| `focus.angle` | Tilt of the band, from -90 to 90 degrees; 0 is level                        | The seed picks between -15 and 15                                           |
| `focus.size`  | Width of the sharp region, as a share of the short side                     | `0.3`                                                                       |
| `light.angle` | Where the light comes from, from -180 to 180 degrees clockwise from the top | The seed picks between -60 and 60                                           |

Settings the seed picks stay the same for that image, and the sidecar records them. Copy one into your config to keep it while changing the seed.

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
