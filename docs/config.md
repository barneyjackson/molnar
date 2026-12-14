# Collections

List the images in `molnar.config.yaml` (or `.yml`, or `.json`) and run `molnar batch`:

```yaml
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

Each image accepts every [command-line option](cli.md#generate-one-image) in its long form (`formats`, `out`, `palette`, `invert`, `effects`, `options`, ...). Image values override `defaults`. `palette`, `effects`, `options` and `watermark` merge one level deep. Paths, including `out`, are relative to the config file.

## Discover images instead of listing them

When every article lives in its own folder, let molnar find them. `discover` takes a glob, relative to the config file. Each match becomes an image named after the folder that holds it:

```yaml
discover: articles/*/index.md

defaults:
  out: articles/{slug}
  name: hero
  motif: any # each article's seed picks a motif

images: # optional: overrides for discovered images, matched by slug
  - slug: why-cron-jobs-fail-silently
    motif: interrupted
```

A new article folder gets its image on the next `molnar batch`, and existing ones report `unchanged`. Images listed under `images` that no folder matches are still generated. A folder name that can't be a slug is an error that names the path.

molnar validates the whole config before it draws anything, and reports every problem along with the image's position, for example `images.2.density: Too big: expected number to be <=1`.

## Check committed images in CI

`molnar batch --check` draws nothing. It compares each image's committed files with its sidecar and the config, lists any that are stale, and exits 1 if there are any. It never re-renders, so it gives the same answer on every platform, which makes it a good CI step when generated images are committed.

`molnar batch` also takes `--force`, to rewrite every file, and `-q, --quiet`, to print only the summary.
