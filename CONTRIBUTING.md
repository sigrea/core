# Contributing to @sigrea/core

## Development

Install [Vite+](https://viteplus.dev/guide/). Node.js and pnpm versions are set in
`.node-version` and `package.json`.

```sh
vp env install
vp install --frozen-lockfile
```

Run `vp run cicheck` for the same checks as CI. Pass a test file to
`vp test run` to run it on its own. Use `vp hooks enable` to opt in to the
pre-commit hook.

Use a Conventional Commit title, such as `fix: stop a watcher after disposal`.
The title becomes the squash commit message.

## Releasing

Open a PR that bumps `package.json` and adds a `## vX.Y.Z` section to
`CHANGELOG.md`. Describe the changes users will notice.

After the PR merges and CI passes on its `main` commit, substitute the commit
SHA and version below.

```sh
git fetch origin main
git tag -a vX.Y.Z SHA -m vX.Y.Z
git push origin refs/tags/vX.Y.Z
```

The tag workflow checks the tarball, publishes it to npm, and creates the
GitHub Release from the changelog. If publishing is interrupted, run
`gh run rerun RUN_ID --failed` to reuse the checked tarball. If the same tarball
is already on npm, the rerun can finish creating the GitHub Release. Cut a new
version if the tagged code needs changes.
