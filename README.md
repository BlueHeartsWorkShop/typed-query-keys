# typed-query-keys

[![npm version](https://img.shields.io/npm/v/typed-query-keys)](https://www.npmjs.com/package/typed-query-keys)
[![CI](https://github.com/BlueHeartsWorkShop/typed-query-keys/actions/workflows/ci.yml/badge.svg)](https://github.com/BlueHeartsWorkShop/typed-query-keys/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[한국어](README.ko.md)

A zero-dependency TypeScript package for building, canonicalizing, and matching query keys. Includes ESM and CommonJS builds with TypeScript declarations.

- Infer readonly literal tuples from topics, IDs, and filters.
- Compose hierarchical keys and reuse their prefixes for invalidation.
- Normalize numeric IDs and canonicalize plain objects when needed.
- Build reusable TanStack Query v5 options with a typed `queryKey` in the query function.

## Install

Requires Node.js 20 or later. The examples use TypeScript 5.7 or later.

```sh
pnpm add typed-query-keys
```

## Quick start

```ts
import createQueryKeys from 'typed-query-keys'

const users = createQueryKeys('users')

users.all                             // readonly ['users']
users.topic                           // same tuple as users.all
users.one(42)                         // readonly ['users', 42]
users.make(['list', { active: true }]) // readonly ['users', 'list', { readonly active: true }]
```

## API

### `createQueryKeys(topic, options?)`

Returns a builder for a string topic. Each generated key tuple is frozen. The named and default exports are equivalent.

| Builder member | Result |
| --- | --- |
| `all`, `topic` | The same prefix tuple |
| `one(id)` | The prefix followed by one part |
| `make(parts)` | The prefix followed by the elements of the supplied array |
| `scope(...parts)` | A builder with the supplied parts appended to its prefix |
| `nest(subTopic)` | A builder with a string subtopic appended to its prefix |
| `nest(subTopic, creator)` | The value returned by `creator` with the nested builder |

Use `createQueryKeys(topic, creator, options?)` to return your own registry from a root builder. The root options carry through `scope` and `nest`.

```ts
import { createQueryKeys } from 'typed-query-keys'

const organizations = createQueryKeys('organizations', (root) => ({
  all: root.all,
  members: (orgId: number) =>
    root.scope(orgId).nest('members', (members) => ({
      all: members.all,
      detail: (memberId: number) => members.one(memberId),
    })),
}))

organizations.members(7).all       // ['organizations', 7, 'members']
organizations.members(7).detail(3) // ['organizations', 7, 'members', 3]
```

| Option | Behavior |
| --- | --- |
| `normalizeIds: 'preserve' \| 'string'` | Defaults to `'preserve'`. Use `'string'` to convert direct `number` and `bigint` parts added by `one`, `make`, or `scope` to strings. Values inside objects and arrays retain their types. |
| `canonicalize: boolean` | Defaults to `true`. Set it to `false` to retain nested object and array references in generated keys. |

```ts
const users = createQueryKeys('users', { normalizeIds: 'string' })
users.one(42)  // ['users', '42'], typed as readonly ['users', string]
users.one(42n) // ['users', '42']
```

### `canonicalizeKey(key)` and `canonicalizeValue(value)`

Both retain the input type and recursively copy arrays and plain objects. They sort enumerable string keys lexicographically, subject to JavaScript's enumeration rules for integer index keys. Array order, circular references, and shared references within a copy are preserved. Dates, regular expressions, maps, sets, and other class instances retain their identity, and primitive values pass through. `canonicalizeKey` freezes the returned outer tuple.

```ts
import { canonicalizeKey } from 'typed-query-keys'

const key = canonicalizeKey(['users', { status: 'active', page: 2 }])
// ['users', { page: 2, status: 'active' }]
```

### `matchesQueryKey(queryKey, prefix, options?)`

Matches the outer array by prefix by default. Plain objects are compared recursively by their own enumerable properties, regardless of key order. The prefix may specify a subset of object properties. Nested arrays compare by length and element order. Primitive values use `Object.is`, dates compare by timestamp, regular expressions compare by source and flags, and other class instances compare by identity.

- `exact: true` requires the whole key and all nested object properties to match.
- `partialObjectMatch: false` requires whole-object equality while still allowing an outer prefix match.

```ts
import { matchesQueryKey } from 'typed-query-keys'

const key = ['users', { page: 2, status: 'active' }, 'list']
matchesQueryKey(key, ['users', { status: 'active' }]) // true
matchesQueryKey(key, ['users', { status: 'active' }], { partialObjectMatch: false }) // false
matchesQueryKey(key, ['users'], { exact: true }) // false
```

### `queryOptions(options, config?)`

Keeps the exact readonly tuple type of `options.queryKey`, exposes it in `queryFn` via `QueryFnContext`, and preserves extra fields such as `staleTime`, `enabled`, and `select`. It returns a shallow copy with a canonicalized query key by default. Pass `{ canonicalize: false }` as the second argument to return the original options.

### `mergeQueryKeys(groups)`

Returns a frozen shallow copy of an object of registries or builders, preserving each group's name and type.

```ts
import { createQueryKeys, mergeQueryKeys } from 'typed-query-keys'

const keys = mergeQueryKeys({
  users: createQueryKeys('users'),
  projects: createQueryKeys('projects'),
})

keys.projects.one(10) // readonly ['projects', 10]
```

### Exported types

| Type | Purpose |
| --- | --- |
| `QueryKeyTopic`, `QueryKeyPrimitive`, `QueryKeyPart`, `QueryKey` | Topics, supported parts, and readonly key arrays |
| `NormalizeIdsMode`, `QueryKeyOptions`, `NormalizedPart`, `NormalizedTuple` | Builder configuration and type-level normalization |
| `QueryKeyBuilder`, `QueryKeyCreator` | Builders with a typed prefix and their creator callbacks |
| `MatchQueryKeyOptions`, `QueryFnContext` | Match options and the query function's typed key context |
| `InferQueryKey<T>` | Extracts a key type from a tuple, key-returning function, builder, or query options object |

## TanStack Query v5

Use the options object with `useQuery` or `prefetchQuery`. Use the builder's prefix to invalidate a group. Keep keys JSON-serializable for TanStack Query's default hashing. [TanStack Query keys](https://tanstack.com/query/v5/docs/framework/react/guides/query-keys)

```ts
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createQueryKeys, queryOptions } from 'typed-query-keys'

const users = createQueryKeys('users').nest('detail')

declare function fetchUser(id: number): Promise<{ id: number; name: string }>

const userOptions = (id: number) =>
  queryOptions({
    queryKey: users.one(id),
    queryFn: ({ queryKey: [, , userId] }) => fetchUser(userId),
    staleTime: 60_000,
    enabled: id > 0,
    select: (user: Awaited<ReturnType<typeof fetchUser>>) => user.name,
  })

export function useUser(id: number) {
  const client = useQueryClient()
  return {
    query: useQuery(userOptions(id)),
    prefetch: () => client.prefetchQuery(userOptions(id)),
    invalidateDetails: () => client.invalidateQueries({ queryKey: users.all }),
  }
}
```

For cache reads that infer the query data type from the key, wrap the options with TanStack Query's own `queryOptions` helper. [TanStack Query options](https://tanstack.com/query/v5/docs/framework/react/guides/query-options)

## Development

```sh
pnpm install
pnpm check
```

## License

[MIT](LICENSE)
