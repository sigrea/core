# Contributing to @sigrea/core

## Development

Install [Vite+](https://viteplus.dev/guide/). Node.js and pnpm versions are set in
`.node-version` and `package.json`.

```sh
vp env install
vp install --frozen-lockfile
```

- `vp check` — formatting, lint, and TypeScript checks
- `vp test run` — tests
- `vp test run --coverage` — coverage
- `vp pack` — ESM/CJS bundles and declarations
- `vp fmt` — format source files
- `vp run cicheck` — checks, tests, packaging, and smoke checks

The pre-commit hook checks and fixes staged files. Run `vp run cicheck` before
opening a PR.

Use a Conventional Commit title, such as `fix: stop a watcher after disposal`.
The title becomes the squash commit message.
Mention any breaking changes, manual checks, or known issues in the PR description.

## Releasing

Start on a clean `main` matching `origin/main`. Write the Markdown release notes
outside the checkout and omit the version heading.

```sh
SIGREA_RELEASE_VERSION=x.y.z vp run release_version /path/to/notes.md
vp run push_release
```

`release_version` checks the checkout, adds the notes under the new version in
`CHANGELOG.md`, bumps the version, and creates a local commit and annotated tag.

`push_release` asks before pushing main and the release tag together. If either
update fails, neither is pushed. It does not push other local tags.

The tag workflow publishes to npm using OIDC, then creates the GitHub Release
from CHANGELOG with `gh`. Reruns leave existing release notes alone.

If the commit fails, inspect the staged files, fix the error, and commit the
release with `git commit -m "chore(release): vx.y.z"`. If the tag is still missing,
rerun `release_version` with the same version and notes.

### Recovering a release commit

A Git hook can change the release commit's message or files. Release preparation
will refuse to tag that commit. Use `git show` with the SHA in the error to verify
that it is the release commit you just prepared. If the inputs changed, retry
with the original version and notes.

If the commit still differs, fetch the remote branches and tags before moving
local `main`. Replace `vx.y.z` with the release tag in the commands below.

```sh
git fetch origin --tags
git status --short --branch
git rev-list --parents -n 1 HEAD
git rev-parse origin/main
git branch -r --contains HEAD
git tag --list vx.y.z
```

Continue only on a clean `main` with that release commit at `HEAD` and
`origin/main` as its only parent. The branch and tag lookups must be empty.
If any check differs, preserve the local changes and reconcile them first.

Fix the hook that changed the commit, then save the failed commit on a backup
branch before moving local `main` back to `origin/main`.

```sh
git branch release-backup-vx.y.z HEAD && git reset --keep origin/main
```

Use a new backup name if that branch already exists. Once both commands succeed,
run `release_version` again with the original version and notes.

## Failed releases

Rerun a failed publish job on the same tag. If the version is already on npm, the
job skips npm publication and creates the GitHub Release if it is missing.

If the tagged code needs changing, cut a new version. Do not move a tag that has
already been pushed. Published npm versions cannot be reused, even after
unpublishing.
