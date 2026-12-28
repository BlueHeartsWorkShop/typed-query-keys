# typed-query-keys

[![CI](https://github.com/BlueHeartsWorkShop/typed-query-keys/actions/workflows/ci.yml/badge.svg)](https://github.com/BlueHeartsWorkShop/typed-query-keys/actions/workflows/ci.yml)
[![Docs](https://github.com/BlueHeartsWorkShop/typed-query-keys/actions/workflows/docs.yml/badge.svg)](https://blueheartsworkshop.github.io/typed-query-keys/)
[![npm version](https://img.shields.io/npm/v/typed-query-keys)](https://www.npmjs.com/package/typed-query-keys)
[![MIT License](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen)](https://www.npmjs.com/package/typed-query-keys?activeTab=dependencies)

[한국어](./README.ko.md) · [Documentation](https://blueheartsworkshop.github.io/typed-query-keys/)

Build, canonicalize, and match hierarchical query keys in TypeScript with zero runtime dependencies. The package ships ESM and CommonJS builds with TypeScript declarations.

- Infer readonly literal tuples from topics, IDs, and filters.
- Reuse scoped and nested prefixes to invalidate related cache entries.
- Optionally normalize numeric IDs to strings and canonicalize arrays and plain objects.
- Compare keys with a standalone matcher and reuse them across TanStack Query v5.

## Install

Requires Node.js 20 or later. The examples use TypeScript 5.7 or later.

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

## TanStack Query v5

Pass the builder's key to TanStack Query's own `queryOptions` to share options between hooks and cache methods. Use JSON-serializable values in keys with the default hash.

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
| [Comparison](https://blueheartsworkshop.github.io/typed-query-keys/comparison) | Manual keys and other libraries |
| [Releasing](https://blueheartsworkshop.github.io/typed-query-keys/releasing) | OIDC Trusted Publishing |

## Project

[Changelog](./CHANGELOG.md) · [Contributing](./CONTRIBUTING.md) · [Security policy](./SECURITY.md) · [MIT License](./LICENSE)
