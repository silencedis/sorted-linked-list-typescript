# Release guide

Releases are published by `.github/workflows/release.yml` after the workflow
validates the tag and runs the quality checks.

1. Update the version in `package.json` and `package-lock.json`.
2. Run `npm ci` and `npm run check` from a clean checkout.
3. Merge the version change to `main` and wait for CI.
4. Create and publish a GitHub release whose tag exactly matches `vX.Y.Z`.

The workflow rejects a tag that does not match `package.json`.
