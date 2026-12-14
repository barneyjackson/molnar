# Contributing

Bug reports, ideas for algorithms and pull requests are all welcome. Open an issue first for anything large, so we can agree on the shape before you build it.

## Setup

molnar uses pnpm 12 and Node 22.18 or later. Install pnpm with `npm i -g pnpm@12`, or with Corepack 0.37 or later (`npm i -g corepack@latest`, then `corepack enable`): the Corepack bundled with Node 22 cannot start pnpm 12.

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

The wordmark in `docs/brand/` is generated: `pnpm brand` outlines it from IBM Plex Mono, and a test fails if the committed files fall out of date.

## Adding an algorithm

Algorithms live in `src/algorithms/`. [docs/algorithms.md](docs/algorithms.md) covers the interface, the determinism rules and the golden tests a new one needs.

## Pull requests

Keep each pull request to one change, with its tests. `pnpm lint`, `pnpm typecheck` and `pnpm test` must pass.

If the change is something users would notice, add a changeset with `pnpm changeset`. It becomes the entry in `CHANGELOG.md` when the next version is released. See [.changeset/README.md](.changeset/README.md).
