# Changesets

Each pull request that changes what users see adds a changeset: run `pnpm changeset`, pick the bump (patch, minor or major) and describe the change in one sentence. Merging to main opens a release pull request that bumps the version and writes `CHANGELOG.md`; merging that publishes to npm.

Changes that redraw existing images, such as an algorithm version bump, are at least minor while molnar is 0.x.
