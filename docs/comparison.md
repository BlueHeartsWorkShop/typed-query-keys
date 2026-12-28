# Comparison

[한국어](./comparison.ko.md)

Query key management can be solved at several layers—from plain `as const` tuples to full RPC frameworks. `typed-query-keys` focuses strictly on **framework-agnostic key construction, canonicalization, and matching** with zero runtime or peer dependencies.

> Package metadata below reflects published manifests checked in December 2026 (`@lukemorales/query-key-factory@1.3.4`, `react-query-kit@3.4.1`, `@tanstack/react-query@5.109.0`, `swr@2.5.1`). Always check each project's latest release notes before deciding.

## Feature matrix

| Dimension | `typed-query-keys` | Manual `as const` + TanStack `queryOptions` | [`@lukemorales/query-key-factory`](https://github.com/lukemorales/query-key-factory) | [`react-query-kit`](https://github.com/liaoliao666/react-query-kit) | [`tRPC`](https://trpc.io/) / [`ts-rest`](https://ts-rest.com/) / codegen | [`SWR`](https://swr.vercel.app/) key patterns |
| --- | --- | --- | --- | --- | --- | --- |
| **Primary scope** | Key building, canonicalization, and matching | Full manual control + native TanStack options | Declarative key & query store | Reusable typed query/mutation hooks | End-to-end API contract & auto-generated keys | Built-in SWR key conventions |
| **Runtime dependencies** | **0** | **0** | **0** | **0** | Framework/router stack | `dequal`, `use-sync-external-store` |
| **Peer dependencies** | **None** | `@tanstack/*-query` | `@tanstack/query-core`, `@tanstack/react-query` | `@tanstack/react-query` | React / TanStack / API server | `react` |
| **Framework support** | **Any** (React, Vue, Solid, Svelte, Angular, Node) | Any TanStack Query adapter | TanStack Query (v4/v5) | React only | Adapter-dependent | React only |
| **Footprint** | ~2.8 kB gzipped ESM (`0` deps) | 0 B extra | ~107 kB unpacked | ~347 kB unpacked | Full client/router layer | Part of SWR |
| **Readonly literal tuples** | Automatic (no `as const`) | Manual `as const` per factory | Inferred from declarations | Built from base key + variables | Generated from procedure path | Manual tuple/string/object |
| **Hierarchical prefixes** | `nest`, `scope`, `.all` | Manual spread conventions | Nested & `_def` prefixes | Router-style grouping | Procedure-path prefixes | Manual array/string conventions |
| **ID normalization** | Built-in (`normalizeIds: 'string'`) | Manual per factory | Manual | Manual | Schema-driven | Manual |
| **Canonicalized & deeply frozen copies** | Built-in (on by default, iterative) | Manual (TanStack hashes keys at lookup) | Not built-in | Not built-in | Not applicable | SWR `stableHash` at lookup |
| **Standalone prefix matcher** | `matchesQueryKey` (no `QueryClient`) | Write your own / `partialMatchKey` | Uses TanStack filters | Uses TanStack filters | Uses TanStack / client utils | SWR `mutate(matcher)` |
| **Options helper & `DataTag`** | Standalone `queryOptions` (`skipToken` OK, no `DataTag`) | Official `queryOptions` (**with `DataTag`**) | Query defs include `queryFn` | `getOptions` on generated hooks | Built-in `queryOptions` / hooks | SWR config options |
| **Generated hooks / mutations** | No | No | No | **Yes** (queries, mutations, infinite, middleware) | **Yes** | Built-in `useSWR` |
| **Minimum TypeScript** | TS >= 5.4 (`lib: ES2022`) | TS >= 4.7 (TanStack v5) | TS >= 4.7 | TS >= 4.7 | TS >= 5.0 | TS >= 4.7 |

## Side-by-side code comparison

The same `users` domain (`list` with filters, `detail` by ID, cache invalidation, and `useQuery`) written four ways:

### 1. `typed-query-keys` + TanStack Query v5 `queryOptions`

```ts
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import { createQueryKeys } from 'typed-query-keys'

type UserFilters = { role?: string; active?: boolean }

export const userKeys = createQueryKeys('users', (root) => ({
  all: root.all,
  lists: root.nest('list').all,
  list: (filters: UserFilters) => root.nest('list').one(filters),
  details: root.nest('detail').all,
  detail: (id: number) => root.nest('detail').one(id),
}))

export const userDetailOptions = (id: number) =>
  queryOptions({
    queryKey: userKeys.detail(id), // readonly ['users', 'detail', number]
    queryFn: ({ queryKey: [, , userId], signal }) => fetchUser(userId, signal),
  })

// Usage
const { data } = useQuery(userDetailOptions(42))
queryClient.invalidateQueries({ queryKey: userKeys.details })
```

### 2. Manual `as const` + TanStack Query v5 `queryOptions`

```ts
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query'

export const userKeys = {
  all: ['users'] as const,
  lists: () => [...userKeys.all, 'list'] as const,
  list: (filters: UserFilters) => [...userKeys.lists(), filters] as const,
  details: () => [...userKeys.all, 'detail'] as const,
  detail: (id: number) => [...userKeys.details(), id] as const,
}

export const userDetailOptions = (id: number) =>
  queryOptions({
    queryKey: userKeys.detail(id),
    queryFn: ({ queryKey: [, , userId], signal }) => fetchUser(userId, signal),
  })

const { data } = useQuery(userDetailOptions(42))
queryClient.invalidateQueries({ queryKey: userKeys.details() })
```

This adds **zero dependencies** and is often enough for small apps. The trade-off is repeated spread + `as const` boilerplate, mutable key arrays unless frozen manually, and convention-only ID normalization.

### 3. `@lukemorales/query-key-factory`

```ts
import { createQueryKeys } from '@lukemorales/query-key-factory'

export const users = createQueryKeys('users', {
  list: (filters: UserFilters) => ({
    queryKey: [{ filters }],
    queryFn: ({ signal }) => fetchUsers(filters, signal),
  }),
  detail: (id: number) => ({
    queryKey: [id],
    queryFn: ({ signal }) => fetchUser(id, signal),
  }),
})

// Usage
const { data } = useQuery(users.detail(42))
queryClient.invalidateQueries({ queryKey: users.detail._def })
```

Great when you want keys and `queryFn` colocated in a declarative store with automatic `_def` prefixes. Unlike `typed-query-keys`, it couples key definitions to TanStack Query's peer dependencies and prescribes the store shape.

### 4. `react-query-kit`

```ts
import { createQuery } from 'react-query-kit'

export const useUser = createQuery({
  queryKey: ['users', 'detail'],
  fetcher: (variables: { id: number }, { signal }) => fetchUser(variables.id, signal),
})

// Usage
const { data } = useUser({ variables: { id: 42 } })
queryClient.invalidateQueries({ queryKey: useUser.getKey() })
```

Ideal when a React team wants standardized custom hooks (`useUser`, `useInfinite*`, mutations, middleware) out of the box. `typed-query-keys` intentionally generates no hooks so it stays framework-agnostic and keeps TanStack Query calls explicit.

### 5. End-to-end typed RPC / codegen (`tRPC`, `ts-rest`, `oRPC`, OpenAPI)

If your client already generates query keys from a shared router or OpenAPI/GraphQL schema (for example `trpc.users.detail.queryOptions({ id: 42 })` or `trpc.users.pathFilter()`), **you usually do not need `typed-query-keys`**. Reach for `typed-query-keys` only for non-RPC client state or custom REST endpoints that live outside the generated contract.

### 6. `SWR`

SWR supports string, tuple, object, and falsy conditional keys (`() => id ? ['users', id] : null`) and hashes keys internally with `stableHash`. You can still use `typed-query-keys` to construct frozen, normalized tuples for SWR (`useSWR(id ? userKeys.detail(id) : null, fetcher)`) and use `matchesQueryKey` inside SWR's global `mutate((key) => Array.isArray(key) && matchesQueryKey(key, userKeys.details))`.

## Semantic differences vs TanStack Query core

TanStack Query has its own internal `hashKey` and `partialMatchKey`. When combining `typed-query-keys` with TanStack Query (or using `matchesQueryKey` outside a `QueryClient`), note these exact differences:

| Behavior | `typed-query-keys` (`canonicalizeKey` / `matchesQueryKey`) | TanStack Query core (`hashKey` / `partialMatchKey`) |
| --- | --- | --- |
| **Plain object key order** | Sorted deterministically on creation; `Object.keys()` order is stable | Sorted during `JSON.stringify` hashing |
| **Immutability** | Recursively deep-frozen (`Object.freeze`) for plain arrays and plain objects | Input arrays/objects remain mutable |
| **Nested arrays** | Compared by exact length and element order (even in prefix mode) | `partialMatchKey` compares elements up to pattern length |
| **`Date` and `RegExp`** | Value equality (timestamp / source + flags), cross-realm safe | `hashKey` serializes `Date` to ISO string and `RegExp` to `{}` |
| **`-0` and `NaN`** | SameValueZero (`-0 === +0`, `NaN === NaN`) | `JSON.stringify` turns `NaN` into `null` |
| **`bigint`** | Preserved safely, or coerced to `string` with `normalizeIds: 'string'` | Throws `TypeError` in default `JSON.stringify` `hashKey` unless normalized or custom `queryKeyHashFn` is provided |
| **Sparse array holes** | Holes preserved; a hole differs from explicit `undefined` | `JSON.stringify` serializes holes as `null` |
| **`Map`, `Set`, `URL`, `TypedArray`, classes** | Preserved by reference (not frozen, matched by identity) | `hashKey` serializes most class instances to `{}` |
| **Cycles & deep graphs** | Iterative traversal + coinductive matching (no stack overflow or DAG blowup) | `JSON.stringify` throws on circular structures |

## Migration guides

### From manual `as const` factories

Adopt incrementally—one domain file at a time—without changing any `useQuery` or `invalidateQueries` call sites, because the output tuples are identical:

```ts
// Before
export const userKeys = {
  all: ['users'] as const,
  detail: (id: number) => [...userKeys.all, 'detail', id] as const,
}

// After (drop-in replacement for the exact same tuple shapes)
export const userKeys = createQueryKeys('users', (root) => ({
  all: root.all,
  detail: (id: number) => root.nest('detail').one(id),
}))
```

### From `@lukemorales/query-key-factory`

1. Replace `createQueryKeys('users', { ... })` with the builder callback and move `queryFn` into TanStack Query v5's native `queryOptions(...)`.
2. Replace `._def` invalidation prefixes with `.all` (or a nested builder's `.all`).
3. Replace `mergeQueryKeys(users, posts)` with `mergeQueryKeys({ users, posts })`.

### From `react-query-kit`

Keep your existing hooks while extracting shared key definitions into `typed-query-keys`, then pass `userKeys.detail(id)` to `queryOptions` as you migrate components to vanilla TanStack Query v5 or share keys with non-React modules (SSR loaders, Vue/Solid/Svelte, workers).

## When to choose `typed-query-keys`

- **Zero dependencies & framework-agnostic.** Share one key registry across React, Vue, Solid, Svelte, Angular, SSR loaders, and Node/worker scripts.
- **Strong tuple types without `as const` repetition.** `nest` and `scope` keep prefixes DRY and inherit `normalizeIds` / `canonicalize` automatically.
- **Defensive runtime guarantees.** Returned keys are deeply frozen, immune to caller mutation, cross-realm safe, and protected against sparse-array or diamond-DAG pathological inputs.
- **Standalone matching.** `matchesQueryKey` works in unit tests, custom caches, SWR `mutate` predicates, or WebSocket invalidation routers without instantiating a `QueryClient`.

## When NOT to use `typed-query-keys`

- **You already use `tRPC`, `ts-rest`, `oRPC`, or OpenAPI/GraphQL codegen** that generates typed query keys and options from your API schema.
- **Your app has only a handful of queries** where plain `as const` arrays + TanStack Query v5 `queryOptions` are simpler and require no extra package.
- **You want generated hooks, mutations, infinite queries, or middleware** — prefer `react-query-kit`.
- **You want one single helper that both constructs keys and attaches TanStack's `DataTag`** for `getQueryData` return-type inference — use `typed-query-keys` for keys and pass them to TanStack Query's official `queryOptions`.
- **Your keys contain large mutable graphs or non-JSON instances (`Map`, `Set`, `URL`, `TypedArray`)** where cloning/freezing adds unnecessary work or you expect structural equality on `Map`/`Set`.

[TanStack Query v5 integration](./tanstack-query.md) · [Canonicalization and matching](./canonicalization-and-matching.md) · [Guide](./guide.md)
