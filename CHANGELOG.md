# Changelog

[한국어](./CHANGELOG.ko.md)

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versioning follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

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

[Unreleased]: https://github.com/BlueHeartsWorkShop/typed-query-keys/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/BlueHeartsWorkShop/typed-query-keys/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/BlueHeartsWorkShop/typed-query-keys/releases/tag/v0.1.0
