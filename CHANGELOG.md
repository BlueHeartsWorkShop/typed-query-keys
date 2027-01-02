# Changelog

[한국어](https://github.com/BlueHeartsWorkShop/typed-query-keys/blob/main/CHANGELOG.ko.md)

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versioning follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed (breaking)

- YAML parser: unquoted values starting with `|`, `>`, `&`, `*`, or `!` are now errors instead of strings (for example `>=` or `!important`); quote them
- YAML parser: plain keys starting with `&`, `*`, or `!` and nested lists written on one line (`- - a`) are now errors; quote them to use them as text
- YAML parser: ` #` after a quote inside unquoted text now starts a comment, so `say "hi # there"` reads as `say "hi`; quote the whole value to keep it
- YAML parser: a quote inside unquoted text no longer protects what follows it. A list item such as `- Use one of, "type: topic"` now reads as a mapping, and inside `{ }` or `[ ]` a comma, bracket, or ` #` after such a quote splits or breaks the value (`[say "a, b"]` is two items). Quote the whole value to keep it
- YAML parser: `- -` is a nested list and is now an error; write `- "-"` for the text

### Fixed

- YAML parser: a leading `---` and a trailing `...`, which used to fail, are now accepted; content after `...` or a second `---` is reported as unsupported
- YAML parser: an unquoted value containing commas or brackets (`a, b`) is read as one string outside `[ ]` and `{ }` instead of failing
- YAML parser: a quote inside a plain value (`Bob's room # note`) no longer hides the trailing comment
- YAML parser: block scalars, anchors, aliases, and tags are rejected instead of being read as plain strings
- YAML parser: lists at the same indentation as their key are accepted
- The JSON Schema is now served by the docs site, and the CLI usage in the docs matches the CLI

## [0.2.0] - 2026-12-29

### Added

- YAML-first declarative spec (`src/spec/`) for defining hierarchical query keys as code-first YAML
- zero-dep YAML subset parser (`parseQueryKeysYaml`) with prototype-pollution protection and depth limits
- strict validator (`validateQueryKeysSpec`) with prototype-pollution and depth guards for spec validation
- runtime builder (`createQueryKeysFromSpec`) that compiles a validated spec into query key objects
- literal-preserving TypeScript codegen (`generateQueryKeysCode`) generating typed key factories from specs
- CLI (`typed-query-keys validate|generate`) for validating YAML specs and generating TypeScript code
- JSON Schema Draft 2020-12 (`schema/query-keys.schema.json`) for editor validation and type safety
- `./spec` package export providing `parseQueryKeysYaml`, `validateQueryKeysSpec`, `createQueryKeysFromSpec`, and `generateQueryKeysCode`

### Changed

- Updated comparison links at bottom of CHANGELOG

## [0.1.4] - 2026-12-28

### Fixed

- Exclude local and cross-realm `Object.prototype` from `isPlainObject` so `canonicalizeKey` preserves them by reference without cloning or freezing and `matchesQueryKey` does not falsely match them against `{}`.
- Synced `docs/api.md` and `docs/api.ko.md` with the public exports from `src/index.ts`, including all four `createQueryKeys` overloads, conditional `QueryKeyOptions`, and `exactOptionalPropertyTypes`-safe `MatchQueryKeyOptions`.
- Added the missing `[0.1.3]` compare reference link and updated `[Unreleased]` to compare from `v0.1.3...HEAD` (now `v0.1.4...HEAD`).

### Tests

- Added regression tests for local and cross-realm `Object.prototype`, `JSON.parse` prototype-pollution keys (`__proto__`, `constructor`, `prototype`), enumerable `Symbol` keys, and top-level circular arrays in `matchesQueryKey`.

## [0.1.3] - 2026-12-28

### Fixed

- Synced bilingual documentation (`docs/api`, `docs/tanstack-query`, `docs/guide`, `docs/releasing`) with actual runtime and type behavior: required `QueryFnContext.signal`, updated `queryOptions` overloads (removing stale `KeyedOptions`), deep-freeze immutability under `canonicalize: true`, and automatic `--tag next` prerelease publishing.
- Converted language-switch link in `CHANGELOG.md` to an absolute GitHub URL for npmjs.com rendering.

## [0.1.2] - 2026-12-28

### Added

- Comprehensive bilingual comparison documentation (`docs/comparison.md`, `docs/comparison.ko.md`) and README summaries comparing `typed-query-keys` against manual `as const` + TanStack Query v5 `queryOptions`, `@lukemorales/query-key-factory`, `react-query-kit`, `tRPC`/`ts-rest`/codegen, and `SWR`, including same-domain code comparisons, TanStack core behavior differences, migration guides, and when-not-to-use criteria.
- Node 20/22 CI matrix and ESM/CJS package export smoke tests.

### Fixed

- Preserve sparse array holes in `O(ownKeys)` time without scanning empty indices, use iterative stacks (safe past 100k nesting depth), and apply coinductive pair-visitation in `matchesQueryKey` so cyclic graphs and diamond DAGs run in linear time.
- Harden cross-realm `isPlainObject`/`isPlainArray` checks, reject `Array.prototype` and top-level `Array` subclasses consistently across `canonicalizeKey`, `matchesQueryKey`, and `queryOptions`, and compare `RegExp` flags via internal-slot getters.
- Read `options.queryKey` only once in `queryOptions` when `canonicalize: true`, preventing duplicate getter invocation.
- Tighten TypeScript soundness under both `exactOptionalPropertyTypes: true` and `false`:
  - Preserve `unique symbol` (`skipToken`), `| undefined`, and optional `queryFn?` in `queryOptions` without adding a phantom `queryFn` property when omitted.
  - Eliminate `InlineQueryFn` method-syntax bivariance, validate required and optional `signal` properties against `QueryAbortSignal`, reject mutable `queryKey` callbacks, convert pre-typed mutable tuples to `readonly` outputs, and accept unions of compatible reusable fetchers.
  - Preserve `'preserve' | 'string'` inference in `createQueryKeys` when `normalizeIds` or the entire `options` argument may be `undefined`.

## [0.1.1] - 2026-12-28

### Fixed

- Deeply freeze canonicalized plain objects and arrays inside returned query keys, and freeze `QueryKeyBuilder` instances so nested mutations cannot corrupt shared `scope()` prefixes.
- Use SameValueZero comparison in `matchesQueryKey` for primitives and `Date` timestamps so `-0` and `+0` match consistently alongside `NaN`.
- Handle cross-realm plain objects, `Date`, and `RegExp` values (e.g. `node:vm`, iframes) while rejecting spoofed `Symbol.toStringTag` and prototype-only objects via built-in internal-slot checks.
- Add runtime array guards in `canonicalizeKey`, `builder.make`, `queryOptions`, and `matchesQueryKey`.
- Make `NormalizedTuple` readonly, narrow `queryOptions` return type to `Omit<TOptions, 'queryKey'> & { readonly queryKey: TKey }`, and introduce portable `QueryAbortSignal` so pure ES2022 consumers without DOM or `@types/node` compile cleanly.

### Changed

- Avoid re-cloning already-canonicalized prefixes on `one()`, `make()`, and `scope()` calls.
- Restore `treeshake: true` in `tsup.config.ts` and upgrade GitHub Actions workflows to `actions/checkout@v5` and `actions/setup-node@v5`.

## [0.1.0] - 2026-12-28

### Added

- Type-safe hierarchical key builders with readonly literal tuple inference, scoped and nested prefixes, creator callbacks, and grouped registries.
- Optional conversion of direct numeric and bigint key parts to strings.
- Canonical copies of arrays and plain objects, plus prefix and exact matching with configurable object subset matching.
- A framework-independent `queryOptions` helper and `InferQueryKey` for extracting key types.
- ESM and CommonJS entry points with TypeScript declarations and zero runtime dependencies.

[Unreleased]: https://github.com/BlueHeartsWorkShop/typed-query-keys/compare/v0.1.4...HEAD
[0.2.0]: https://github.com/BlueHeartsWorkShop/typed-query-keys/compare/v0.1.4...v0.2.0
[0.1.4]: https://github.com/BlueHeartsWorkShop/typed-query-keys/compare/v0.1.3...v0.1.4
[0.1.3]: https://github.com/BlueHeartsWorkShop/typed-query-keys/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/BlueHeartsWorkShop/typed-query-keys/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/BlueHeartsWorkShop/typed-query-keys/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/BlueHeartsWorkShop/typed-query-keys/releases/tag/v0.1.0
