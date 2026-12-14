<p>
  <img src="docs/banners/molnar-sample-1.webp" width="100%" alt="flow, connected motif, faro palette: white lines tangled on the left, settling into one smooth current on the right, with a gold thread">
  <img src="docs/banners/molnar-sample-2.webp" width="100%" alt="flow, branching motif, paper palette: dark strands branching across cream paper, with a red thread">
  <img src="docs/banners/molnar-sample-3.webp" width="100%" alt="flow, interrupted motif, blueprint palette: pale currents sweeping across deep blue in broad bands">
  <img src="docs/banners/molnar-sample-4.webp" width="100%" alt="flow, default motif, ember palette: warm lines winding through dark brown, with orange threads">
</p>

# molnar

Deterministic line art for article heroes and social cards. Give it a slug and it draws the same picture every time: no stock photos, no image services, no AI image generation.

Named after [Vera Molnár](https://en.wikipedia.org/wiki/Vera_Moln%C3%A1r), who was drawing with algorithms and a plotter in the 1960s.

- **Same slug, same picture.** Output is byte-for-byte deterministic, so images can live in git.
- **Only redraws what changed.** A sidecar records how each image was made. Unchanged images are skipped, and `--check` fails CI when one is stale.
- **SVG first.** PNG and WebP are rendered from the SVG with [sharp](https://sharp.pixelplumbing.com/), at 2× by default.

## Try it

```bash
npx molnar generate hello-world
```

That writes `hello-world.png` (2400 × 1260, for a 1200 × 630 card) and `hello-world.molnar.json`. Run it again and both are `unchanged`. Pick a motif, a palette and some effects:

```bash
npx molnar generate hello-world -m branching -p paper -e vignette -e grain=0.3 -f png,webp -o public/og
```

molnar needs Node 22.18 or later, and is tested on macOS and Linux. In a project, install it with `pnpm add -D molnar`.

## A whole site

One image per article folder, drawn once and redrawn only when its settings change:

```yaml
# molnar.config.yaml
discover: articles/*/index.md
defaults:
  out: articles/{slug}
  name: hero
  motif: any # each article's seed picks a motif
images: # overrides, by slug
  - slug: hello-world
    palette: blueprint
```

```bash
npx molnar batch           # draw what's new or changed
npx molnar batch --check   # in CI: exit 1 if a committed image is stale
```

## Algorithms, palettes and effects

| Algorithm | Motifs                                     | Picture                                                                                                   |
| --------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `flow`    | default, branching, interrupted, connected | Fine lines traced through a flow field, crowding into strands, with a thread or two in the accent colour. |
| `squares` | drift, order                               | Concentric squares drifting from order into disorder, after Molnár's (Dés)Ordres.                         |

Palettes: `faro`, `paper`, `blueprint`, `mono` and `ember`. Effects: `vignette`, `focus`, `light`, `glow`, `grain`, `perspective` and `pressure`. A watermark SVG can sign every image in a corner.

Each `flow` motif as a 1200 × 630 card, plain and then with effects:

| Plain                                                                                                                                                                                | With effects                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="docs/examples/molnar-example-1.webp" alt="default motif, faro palette: white lines fanning out across near-black, with two gold threads"><br>`default`, `faro`             | <img src="docs/examples/molnar-example-2.webp" alt="default motif, faro palette, with vignette, perspective and pressure: lines receding into a dark horizon"><br>`vignette`, `perspective`, `pressure`              |
| <img src="docs/examples/molnar-example-3.webp" alt="branching motif, paper palette: dark strands branching across cream paper, with a red thread"><br>`branching`, `paper`           | <img src="docs/examples/molnar-example-4.webp" alt="branching motif, paper palette, with glow and grain: softer, sparser strands on grainy paper"><br>`glow`, `grain`                                                |
| <img src="docs/examples/molnar-example-5.webp" alt="interrupted motif, blueprint palette: pale currents on deep blue, split by dark channels"><br>`interrupted`, `blueprint`         | <img src="docs/examples/molnar-example-6.webp" alt="interrupted motif, blueprint palette, with focus and light: the same currents lit and blurred towards the edges"><br>`focus`, `light`                            |
| <img src="docs/examples/molnar-example-7.webp" alt="connected motif, ember palette: warm lines tangled on the left, settling into one current on the right"><br>`connected`, `ember` | <img src="docs/examples/molnar-example-8.webp" alt="connected motif, ember palette, with vignette, glow, perspective and pressure: deep folds in warm brown lines"><br>`vignette`, `glow`, `perspective`, `pressure` |

Every image here has a sidecar beside it with the settings that drew it.

Algorithms are part of molnar and picked by name. molnar never loads code from your project.

## Docs

- [Command line](docs/cli.md): every option, motif, palette and effect, and the watermark
- [Collections](docs/config.md): batch configs, discovery, overrides and `--check`
- [Output](docs/output.md): sidecars, fingerprints and what's deterministic where
- [Recipes](docs/recipes.md): Astro and other static sites
- [From code](docs/api.md): the TypeScript API
- [Adding an algorithm](docs/algorithms.md)

## Used by

[Faro](https://faro.sh), lightweight workflow visibility for scripts and background jobs, draws every article hero on faro.sh with molnar.

## Licence

MIT © [Barney Jackson](https://github.com/barneyjackson). Contributions are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).
