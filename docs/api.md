# From code

molnar's TypeScript API draws and writes images the same way the command line does. Until molnar is on npm, import it from a checkout beside your project, `'../molnar/src/index.ts'`, in place of `'molnar'`.

```ts
import { flow, generateImage, parseImageSpec, renderSvg } from 'molnar'

const svg = await renderSvg(parseImageSpec({ slug: 'hello-world', motif: 'connected' }), flow)

await generateImage(parseImageSpec({ slug: 'hello-world', out: 'public/og' }), {
  cwd: process.cwd(),
})
```

`checkImage(spec, { cwd })` answers the same question as `molnar batch --check` for one image: it returns the image's path, and a `problem` when its committed files are stale.

Every value a spec takes is in [the command-line docs](cli.md), in its long form. `parseImageSpec` validates a spec and fills in the defaults; it throws a `UsageError` that names every problem.
