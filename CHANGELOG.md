# molnar

## 0.1.0

The first release.

- `molnar generate` draws deterministic line art for one slug, as SVG, PNG or WebP, with a sidecar that records how to draw it again.
- `molnar batch` draws a collection from a config, discovers images from folders, skips images that haven't changed, and with `--check` fails CI when a committed image is stale.
- Two algorithms, `flow` and `squares`; five palettes; seven effects; and an optional corner watermark.
