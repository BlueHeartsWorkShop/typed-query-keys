# TanStack Query v5 integration

[한국어](./tanstack-query.ko.md)

`typed-query-keys` builds keys. TanStack Query fetches, caches, and invalidates. The library does not import TanStack Query, so install `@tanstack/react-query` separately.

## Define keys and options

Keep keys and options in a module that both server and client code can import.

```ts
// queries/users.ts
import { queryOptions } from '@tanstack/react-query'
import { createQueryKeys } from 'typed-query-keys'

export type User = { id: number; name: string }
export type UserFilter = { active?: boolean; page?: number }
export declare function fetchUser(id: number, signal: AbortSignal): Promise<User>
export declare function fetchUsers(filter: UserFilter, signal: AbortSignal): Promise<User[]>

export const userKeys = createQueryKeys('users', (root) => {
  const details = root.nest('detail')
  const lists = root.nest('list')
  return {
    all: root.all,                                              // ['users']
    details: details.all,                                       // ['users', 'detail']
    detail: (id: number) => details.one(id),                    // ['users', 'detail', id]
    lists: lists.all,                                           // ['users', 'list']
    list: <const F extends UserFilter>(filter: F) => lists.one(filter),
  }
})

export const userOptions = (id: number) =>
  queryOptions({
    queryKey: userKeys.detail(id),
    queryFn: ({ signal }) => fetchUser(id, signal),
    staleTime: 60_000,
  })

export const userListOptions = (filter: UserFilter) =>
  queryOptions({
    queryKey: userKeys.list(filter),
    queryFn: ({ signal }) => fetchUsers(filter, signal),
  })
```

## `queryOptions`: which one to use

There are two helpers with the same name.

| Helper | Use it when |
| --- | --- |
| `queryOptions` from `@tanstack/react-query` | You use TanStack Query. It tags the key with the data type, so `getQueryData` and `setQueryData` infer it. |
| `queryOptions` from `typed-query-keys` | You want options without a TanStack import. It canonicalizes the key and keeps its literal tuple type, but adds no data type tag. |

With the standalone helper, `signal` is required and typed as `QueryAbortSignal` (the ambient `AbortSignal` when available, otherwise `{ readonly aborted: boolean; readonly reason?: unknown }`), and cache reads need an explicit type argument.

```ts
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { queryOptions } from 'typed-query-keys'
import { userKeys, type User } from './queries/users'

declare function loadUser(id: number, signal?: AbortSignal): Promise<User>

const standaloneUserOptions = (id: number) =>
  queryOptions({
    queryKey: userKeys.detail(id),
    queryFn: ({ queryKey: [, , userId], signal }) => loadUser(userId, signal),
  })

export function useStandaloneUser(id: number) {
  const client = useQueryClient()
  const query = useQuery(standaloneUserOptions(id))
  const cached = () => client.getQueryData<User>(userKeys.detail(id))
  return { query, cached }
}
```

## `useQuery` and `useSuspenseQuery`

```tsx
'use client'
import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { userOptions } from './queries/users'

export function UserName({ id }: { id: number }) {
  const { data, isPending, error } = useQuery(userOptions(id))
  if (isPending) return <p>Loading…</p>
  if (error) return <p>{error.message}</p>
  return <p>{data.name}</p>
}

// Render inside <Suspense> and an error boundary.
export function SuspenseUserName({ id }: { id: number }) {
  const { data } = useSuspenseQuery(userOptions(id))
  return <p>{data.name}</p> // data is User, never undefined
}
```

## `prefetchQuery` and `ensureQueryData`

```ts
import type { QueryClient } from '@tanstack/react-query'
import { userOptions } from './queries/users'

export async function warmUser(client: QueryClient, id: number) {
  // Fills the cache. Resolves to void and does not throw on fetch errors.
  await client.prefetchQuery(userOptions(id))
}

export async function loadUser(client: QueryClient, id: number) {
  // Returns cached data, or fetches it. Fetch errors reject.
  return client.ensureQueryData(userOptions(id))
}
```

`ensureQueryData` returns cached data even when it is stale, unless you pass `revalidateIfStale: true`, which also refetches in the background.

## `invalidateQueries`

### By prefix

A prefix key is usually all you need.

```ts
client.invalidateQueries({ queryKey: userKeys.all })                       // every users query
client.invalidateQueries({ queryKey: userKeys.lists })                     // every list
client.invalidateQueries({ queryKey: userKeys.list({ active: true }) })    // lists whose filter includes active: true
client.invalidateQueries({ queryKey: userKeys.detail(42), exact: true })   // one entry
```

### With a predicate and `matchesQueryKey`

Use a predicate when you need stricter object matching or want to combine conditions.

```ts
import { matchesQueryKey } from 'typed-query-keys'
import { userKeys } from './queries/users'

// Only the filter { active: true }, not { active: true, page: 2 }.
client.invalidateQueries({
  predicate: (query) =>
    matchesQueryKey(query.queryKey, userKeys.list({ active: true }), { partialObjectMatch: false }),
})

// Lists and details, but no other users queries.
client.invalidateQueries({
  predicate: (query) =>
    matchesQueryKey(query.queryKey, userKeys.lists) ||
    matchesQueryKey(query.queryKey, userKeys.details),
})
```

`matchesQueryKey` and TanStack's `queryKey` filter are not identical. For example, `matchesQueryKey` requires nested arrays to have the same length. See [canonicalization and matching](./canonicalization-and-matching.md).

## `setQueryData` and `getQueryData`

Take the key from TanStack's `queryOptions` so the data type follows it.

```ts
import type { QueryClient } from '@tanstack/react-query'
import { userKeys, userOptions } from './queries/users'

export function renameUser(client: QueryClient, id: number, name: string) {
  const { queryKey } = userOptions(id)
  const previous = client.getQueryData(queryKey) // User | undefined

  client.setQueryData(queryKey, (old) => (old ? { ...old, name } : old))

  return {
    rollback: () => client.setQueryData(queryKey, previous),
    revalidate: () => client.invalidateQueries({ queryKey: userKeys.lists }),
  }
}
```

Both methods match the key exactly. Passing a prefix such as `userKeys.details` does not update every detail entry; use `setQueriesData` or `getQueriesData` for that. Update cached data immutably. In an optimistic mutation, also call `cancelQueries` before writing so that an in-flight fetch does not overwrite the value.

## SSR with the Next.js App Router

Create a new `QueryClient` for each server request and reuse one in the browser.

```tsx
// app/get-query-client.ts
import { isServer, QueryClient } from '@tanstack/react-query'

function makeQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } })
}

let browserClient: QueryClient | undefined

export function getQueryClient() {
  if (isServer) return makeQueryClient()
  return (browserClient ??= makeQueryClient())
}
```

```tsx
// app/providers.tsx
'use client'
import { QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { getQueryClient } from './get-query-client'

export function Providers({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={getQueryClient()}>{children}</QueryClientProvider>
}
```

Wrap `children` in `<Providers>` in the root layout. Then prefetch in a Server Component and dehydrate the cache.

```tsx
// app/users/[id]/page.tsx
import { dehydrate, HydrationBoundary } from '@tanstack/react-query'
import { userOptions } from '../../../queries/users'
import { getQueryClient } from '../../get-query-client'
import { UserName } from './user-name' // the Client Component shown above

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id)
  const client = getQueryClient()
  await client.prefetchQuery(userOptions(id))

  return (
    <HydrationBoundary state={dehydrate(client)}>
      <UserName id={id} />
    </HydrationBoundary>
  )
}
```

The server and client must produce the same key. Here both pass a number: `'42'` and `42` are different keys unless the registry uses `normalizeIds: 'string'`. The `params` type above is for Next.js 15 and later.

## `InferQueryKey`

`InferQueryKey<T>` extracts a key type from a tuple, a function returning a key or options, an object with `queryKey`, or a builder with `all`.

```ts
import type { InferQueryKey } from 'typed-query-keys'
import { userKeys, userOptions } from './queries/users'

type DetailKey = InferQueryKey<typeof userKeys.detail> // readonly ['users', 'detail', number]
type OptionsKey = InferQueryKey<typeof userOptions>    // the detail key type
type RootKey = InferQueryKey<typeof userKeys>          // readonly ['users']
```

## Key values

With TanStack's default hash, keep key values JSON-serializable. Convert `bigint` IDs to strings and represent dates, maps, and sets explicitly. See [cache key compatibility](./canonicalization-and-matching.md#cache-key-compatibility).

## Using a YAML spec

You can define your query key registry declaratively in YAML and generate strictly typed builders for TanStack Query:

```sh
npx typed-query-keys generate ./query-keys.yaml -o ./src/query-keys.generated.ts
```

```ts
import { queryOptions } from '@tanstack/react-query'
import { queryKeys } from './query-keys.generated'

export const userOptions = (id: number) =>
  queryOptions({
    queryKey: queryKeys.users.detail({ id }),
    queryFn: ({ signal }) => fetchUser(id, signal),
  })
```

See the [YAML Spec guide](./yaml-spec.md) for the full schema, validation API, and CLI reference.

[Builder guide](./guide.md) · [API reference](./api.md) · [Comparison](./comparison.md)
