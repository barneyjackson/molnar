# Recipes

## Commit the images, check them in CI

molnar's output is deterministic and only rewritten when it changes, so the simplest setup generates images on your machine, commits them with the content, and has CI confirm they're current:

```json
{
  "scripts": {
    "images": "node --conditions=molnar-source ../molnar/src/cli/main.ts batch",
    "images:check": "node --conditions=molnar-source ../molnar/src/cli/main.ts batch --check"
  }
}
```

These run molnar from a checkout beside your project, because molnar isn't on npm yet. Run `pnpm images` after adding or changing an article, commit what it writes, and run `pnpm images:check` in CI, after cloning molnar beside the project and running `pnpm install` in it. The check draws nothing, so it's quick.

## Astro

molnar knows nothing about Astro. Point it at the folders Astro already reads:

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

To generate in the build instead of committing images, run `molnar batch -q && astro build`.

## Other static sites

Any site generator that reads images from the content folder works the same way: point `out` at the folder that holds each page, and reference `hero.png` from the page. For a site that serves images from a public folder, use `out: public/og` and `name: '{slug}'`, then link `/og/<slug>.png` from the page's `og:image`.
