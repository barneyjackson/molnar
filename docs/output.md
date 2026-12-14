# Output and metadata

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

If you format JSON with Prettier, add `*.molnar.json` to `.prettierignore`. Prettier lays sidecars out differently, and molnar would rewrite them on its next run.

SVG output depends only on the parameters, the algorithm version and molnar's pinned dependencies. Raster output also depends on the sharp and libvips build, so PNG and WebP bytes can differ between platforms even when the SVG does not.

molnar pins `simplex-noise` to an exact version, because its noise shapes every `flow` picture. Its other dependencies take compatible updates: they parse input or encode rasters, and don't change what is drawn.
