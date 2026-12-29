# typed-query-keys

[![CI](https://github.com/BlueHeartsWorkShop/typed-query-keys/actions/workflows/ci.yml/badge.svg)](https://github.com/BlueHeartsWorkShop/typed-query-keys/actions/workflows/ci.yml)
[![Docs](https://github.com/BlueHeartsWorkShop/typed-query-keys/actions/workflows/docs.yml/badge.svg)](https://blueheartsworkshop.github.io/typed-query-keys/)
[![npm version](https://img.shields.io/npm/v/typed-query-keys)](https://www.npmjs.com/package/typed-query-keys)
[![MIT License](https://img.shields.io/badge/license-MIT-blue)](https://github.com/BlueHeartsWorkShop/typed-query-keys/blob/main/LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen)](https://www.npmjs.com/package/typed-query-keys?activeTab=dependencies)

[한국어](https://github.com/BlueHeartsWorkShop/typed-query-keys/blob/main/README.ko.md) · [Documentation](https://blueheartsworkshop.github.io/typed-query-keys/)

Build, canonicalize, and match hierarchical query keys in TypeScript with **zero runtime dependencies** and **zero peer dependencies** (~2.8 kB gzipped ESM, framework-agnostic). Ships dual ESM and CommonJS builds with TypeScript declarations.

- Infer readonly literal tuples from topics, IDs, and filters without repeating `as const`.
- Reuse scoped and nested prefixes (`nest`, `scope`, `.all`) to invalidate related cache entries.
- Optionally normalize numeric/`bigint` IDs to strings and canonically sort & deep-freeze plain objects and arrays.
- Compare keys outside any query client with `matchesQueryKey` (iterative, cross-realm safe, cycle/DAG safe).
- Works with TanStack Query v5 (React, Vue, Solid, Svelte, Angular), SWR, or custom caches.

## Install

Requires **Node.js >= 20** and **TypeScript >= 5.4** (`lib: ES2022`).

```sh
pnpm add typed-query-keys
```

## Quick start

```ts
import { createQueryKeys } from 'typed-query-keys'

const users = createQueryKeys('users')
const details = users.nest('detail')

details.one(42)                         // readonly ['users', 'detail', 42]
users.make(['list', { active: true }])  // readonly ['users', 'list', { readonly active: true }]
users.all                               // readonly ['users']
```

## Declarative YAML spec & codegen

Describe query keys once in YAML, validate them, and generate strictly typed TypeScript with zero runtime dependencies.

```yaml
# query-keys.yaml
version: 1
defaults:
  normalizeIds: string
namespaces:
  users:
    keys:
      list:
        static: [active]
        filters:
          q: string?
          page: number?
      detail:
        params:
          id: number
    scopes:
      admin:
        keys:
          audit:
            static: [audit]
```

```sh
# Validate a spec (exits non-zero on errors)
typed-query-keys validate query-keys.yaml

# Generate typed query keys to stdout or a file
typed-query-keys generate query-keys.yaml -o src/query-keys.ts
```

```ts
import {
  createQueryKeysFromSpec,
  generateQueryKeysCode,
  parseQueryKeysYaml,
  validateQueryKeysSpec,
} from 'typed-query-keys/spec'

const spec = parseQueryKeysYaml(yamlSource) // also validates
const code = generateQueryKeysCode(spec)     // typed createQueryKeys/mergeQueryKeys code
const queryKeys = createQueryKeysFromSpec(spec)
```

The JSON Schema for editor autocomplete and CI checks lives at `schema/query-keys.schema.json`.

## Why `typed-query-keys`?

| | `typed-query-keys` | Manual `as const` | `@lukemorales/query-key-factory` | `react-query-kit` |
| --- | --- | --- | --- | --- |
| **Runtime / peer deps** | `0` / None | `0` / None | `0` / TanStack Query | `0` / React + TanStack |
| **Framework-agnostic** | Yes | Yes | TanStack Query | React only |
| **No `as const` boilerplate** | Yes | No | Yes | Yes |
| **Deep-frozen canonical keys** | Built-in | Manual | No | No |
| **Standalone prefix matcher** | `matchesQueryKey` | Manual | TanStack filters | TanStack filters |
| **Generates hooks** | No | No | No | Yes |

See the full [Comparison guide](https://blueheartsworkshop.github.io/typed-query-keys/comparison) (including TanStack Query v5 `queryOptions`, `tRPC`/`ts-rest`, SWR, semantic matrix, and migration guides).

## TanStack Query v5

Pass the builder's key to TanStack Query's own `queryOptions` to share options between hooks and cache methods while keeping `DataTag` inference. Use JSON-serializable values in keys with the default hash (or enable `normalizeIds: 'string'` for `bigint` IDs).

```ts
import { queryOptions as tanstackOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import { createQueryKeys } from 'typed-query-keys'

const details = createQueryKeys('users').nest('detail')
type User = { id: number; name: string }
declare function fetchUser(id: number, signal: AbortSignal): Promise<User>

const userOptions = (id: number) =>
  tanstackOptions({
    queryKey: details.one(id),
    queryFn: ({ queryKey: [, , userId], signal }) => fetchUser(userId, signal),
    staleTime: 60_000,
  })

export function useUser(id: number) {
  const client = useQueryClient()
  return {
    query: useQuery(userOptions(id)),
    prefetch: () => client.prefetchQuery(userOptions(id)),
    invalidateDetails: () => client.invalidateQueries({ queryKey: details.all }),
  }
}
```

## Documentation

| Page | Covers |
| --- | --- |
| [Guide](https://blueheartsworkshop.github.io/typed-query-keys/guide) | Builders, scopes, and ID normalization |
| [TanStack Query v5](https://blueheartsworkshop.github.io/typed-query-keys/tanstack-query) | Hooks, cache operations, and SSR |
| [Canonicalization and Matching](https://blueheartsworkshop.github.io/typed-query-keys/canonicalization-and-matching) | Copy behavior and match semantics |
| [API Reference](https://blueheartsworkshop.github.io/typed-query-keys/api) | Complete function and type signatures |
| [Comparison](https://blueheartsworkshop.github.io/typed-query-keys/comparison) | Manual keys, TanStack v5, key factories, RPC, SWR & migration |
| [Releasing](https://blueheartsworkshop.github.io/typed-query-keys/releasing) | OIDC Trusted Publishing |

## Project

[Changelog](https://github.com/BlueHeartsWorkShop/typed-query-keys/blob/main/CHANGELOG.md) · [Contributing](https://github.com/BlueHeartsWorkShop/typed-query-keys/blob/main/CONTRIBUTING.md) · [Security policy](https://github.com/BlueHeartsWorkShop/typed-query-keys/blob/main/SECURITY.md) · [MIT License](https://github.com/BlueHeartsWorkShop/typed-query-keys/blob/main/LICENSE)

## Engineering Note

Read the full architecture deep dive and design trade-offs on the engineering blog:

- [Cross-Realm Canonicalization & Prefix-Tree Scoped Query Keys](https://blueheartsworkshop.github.io/notes/typed-query-keys-canonicalization.html)
