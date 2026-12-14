# Changesets

Each pull request that changes what users see adds a changeset: run `pnpm changeset`, pick the bump (patch, minor or major) and describe the change in one sentence. Releases are run by hand from the Release workflow in GitHub Actions. With changesets pending, it opens a release pull request that bumps the version and writes `CHANGELOG.md`; run it again after merging that to publish to npm.

Changes that redraw existing images, such as an algorithm version bump, are at least minor while molnar is 0.x.
