# Releasing

[한국어](./releasing.ko.md)

Releases of `BlueHeartsWorkShop/typed-query-keys` use npm Trusted Publishing over OpenID Connect (OIDC). The [release workflow](https://github.com/BlueHeartsWorkShop/typed-query-keys/blob/main/.github/workflows/release.yml) runs in the `npm` GitHub environment. **No `NPM_TOKEN` secret is needed; do not add one.**

## One-time setup

1. In the GitHub repository, create an environment named `npm` under **Settings → Environments**. Add required reviewers if releases need approval. If you restrict deployment branches and tags, allow both `main` and `v*.*.*` tags.
2. Make sure the package already exists on npm. A trusted publisher is configured per existing package, so the very first version has to be published by a maintainer: run `pnpm check`, then `npm publish --access public`.
3. With a recent npm, sign in as a package maintainer with two-factor authentication enabled, then run:

```sh
npm trust github typed-query-keys --file release.yml --repo BlueHeartsWorkShop/typed-query-keys --env npm --allow-publish -y
```

The workflow file name, repository, and environment must match exactly. Update the trust configuration if any of them changes.

## Prepare a release

1. Update `version` in `package.json`.
2. Update `CHANGELOG.md` and `CHANGELOG.ko.md`.
3. Verify locally, then merge into `main`.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm docs:build
```

## Dry run

A manual run with `publish` left off runs the checks, the docs build, the package smoke test, and `npm publish --dry-run`. It publishes nothing and creates no tag or release. It does not prove that OIDC trust is configured correctly.

In GitHub, open **Actions → Release → Run workflow**, or use the CLI:

```sh
gh workflow run release.yml --ref main -f publish=false
```

## Publish

Choose one of the two methods.

### Manual run

```sh
gh workflow run release.yml --ref main -f publish=true
```

A publishing run started manually must use `main`; on other refs the job is skipped. After publishing, the workflow creates and pushes the `v<version>` tag.

### Tag push

```sh
git switch main
git pull --ff-only
git tag v1.2.3
git push origin v1.2.3
```

Replace `1.2.3` with the version in `package.json`. The workflow fails if they differ. Pushing a matching tag publishes immediately, subject to the environment's protection rules.

## What the workflow does

1. Installs locked dependencies, then runs `pnpm check`, `pnpm docs:build`, and ESM and CommonJS smoke tests.
2. Checks that the tag matches the package version and does not point to another commit.
3. Runs `npm publish --provenance --access public`. If that version is already on npm, this step is skipped.
4. Creates a GitHub Release with generated notes, unless one already exists for the tag.

Because completed steps are detected, you can rerun a release that failed partway. This also creates the tag and GitHub Release for a first version you published by hand: run the workflow on `main` with `publish=true`.

## Prereleases

A tag containing `-` produces a GitHub prerelease. The publish command does not pass `--tag`, which current npm versions require for prerelease versions, so update the workflow before publishing one.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Authentication error during publish | The trust configuration matches the repository, `release.yml`, and `npm`. The job has `id-token: write`. |
| Job skipped on a manual run | `publish=true` was selected on a ref other than `main`. |
| Tag or version mismatch | The tag is `v` followed by the exact `package.json` version. |
| Job waiting | The `npm` environment is waiting for approval. |

[Contributing](https://github.com/BlueHeartsWorkShop/typed-query-keys/blob/main/CONTRIBUTING.md)
