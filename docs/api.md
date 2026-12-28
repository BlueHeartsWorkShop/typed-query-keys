# API reference

[한국어](./api.ko.md)

## Functions

These signatures include the public overloads and the internal `KeyedOptions` type used by the public signature.

```ts
export function createQueryKeys<
  const Topic extends QueryKeyTopic,
  N extends NormalizeIdsMode = 'preserve',
>(topic: Topic, options?: QueryKeyOptions<N>): QueryKeyBuilder<readonly [Topic], N>

export function createQueryKeys<
  const Topic extends QueryKeyTopic,
  T,
  N extends NormalizeIdsMode = 'preserve',
>(topic: Topic, creator: QueryKeyCreator<readonly [Topic], T, N>, options?: QueryKeyOptions<N>): T

export default createQueryKeys

export function mergeQueryKeys<const T extends Record<string, unknown>>(keys: T): Readonly<T>

export function canonicalizeKey<const T extends readonly unknown[]>(key: T): T
export function canonicalizeValue<const T>(value: T, seen?: WeakMap<object, unknown>): T

export function matchesQueryKey(
  queryKey: QueryKey,
  prefix: QueryKey,
  options?: MatchQueryKeyOptions,
): boolean

type KeyedOptions<TKey extends QueryKey> = {
  queryKey: TKey
  queryFn?: { callback(context: QueryFnContext<NoInfer<TKey>>): unknown }['callback']
}

export function queryOptions<const TKey extends QueryKey, TOptions>(
  options: TOptions & KeyedOptions<TKey>,
  config?: { canonicalize?: boolean },
): Omit<TOptions, 'queryKey'> & { readonly queryKey: TKey }
```

- `createQueryKeys` and the default export are the same function. Options default to `normalizeIds: 'preserve'` and `canonicalize: true`. If supplied, the creator's return value is returned directly.
- `mergeQueryKeys` freezes a shallow copy of the group record.
- `canonicalizeKey` recursively copies arrays and plain objects, then deep-freezes those copies, including the outer key array. `canonicalizeValue` performs the same copy without freezing and optionally accepts a `WeakMap` used to track copies.
- `canonicalizeKey`, the builder's `make`, and `queryOptions` (with either `canonicalize` setting) throw a `TypeError` when given a non-array key or parts list.
- `matchesQueryKey` defaults to `exact: false` and `partialObjectMatch: true`. Exact matching takes precedence over partial object matching.
- `queryOptions` preserves the precise `queryKey` type and extra options. It shallow-copies the options with a canonicalized key by default. With `{ canonicalize: false }` it returns the original options object. The consumer calls `queryFn` and supplies its context.

## Exported types

```ts
export type QueryKeyTopic = string

export type QueryKeyPrimitive = string | number | bigint | boolean | null | undefined

export type QueryKeyPart = QueryKeyPrimitive | Record<string, unknown> | readonly unknown[] | object

export type QueryKey = readonly unknown[]

export type NormalizeIdsMode = 'preserve' | 'string'

export type QueryKeyOptions<N extends NormalizeIdsMode = 'preserve'> = {
  normalizeIds?: N
  canonicalize?: boolean
}

export type NormalizedPart<T, N extends NormalizeIdsMode> = N extends 'string'
  ? T extends number | bigint
    ? string
    : T
  : T

export type NormalizedTuple<Parts extends readonly unknown[], N extends NormalizeIdsMode> = {
  readonly [Index in keyof Parts]: NormalizedPart<Parts[Index], N>
}

export interface QueryKeyBuilder<
  Prefix extends QueryKey,
  N extends NormalizeIdsMode = 'preserve',
> {
  readonly all: Prefix
  readonly topic: Prefix
  one<const ID extends QueryKeyPart>(id: ID): readonly [...Prefix, NormalizedPart<ID, N>]
  make<const IDs extends readonly QueryKeyPart[]>(ids: IDs): readonly [
    ...Prefix,
    ...NormalizedTuple<IDs, N>,
  ]
  scope<const Parts extends readonly QueryKeyPart[]>(
    ...parts: Parts
  ): QueryKeyBuilder<readonly [...Prefix, ...NormalizedTuple<Parts, N>], N>
  nest<const SubTopic extends string>(
    subTopic: SubTopic,
  ): QueryKeyBuilder<readonly [...Prefix, SubTopic], N>
  nest<const SubTopic extends string, T>(
    subTopic: SubTopic,
    creator: QueryKeyCreator<readonly [...Prefix, SubTopic], T, N>,
  ): T
}

export type QueryKeyCreator<Prefix extends QueryKey, T, N extends NormalizeIdsMode = 'preserve'> =
  (builder: QueryKeyBuilder<Prefix, N>) => T

export interface MatchQueryKeyOptions {
  exact?: boolean
  partialObjectMatch?: boolean
}

export type QueryAbortSignal = typeof globalThis extends {
  AbortSignal: abstract new (...args: never[]) => infer Signal
}
  ? Signal
  : { readonly aborted: boolean; readonly reason?: unknown }

export interface QueryFnContext<TQueryKey extends QueryKey = QueryKey> {
  readonly queryKey: TQueryKey
  readonly signal?: QueryAbortSignal
  readonly meta?: Record<string, unknown>
}

export type InferQueryKey<T> =
  T extends QueryKey ? T
  : T extends (...args: never[]) => infer Result ? InferQueryKey<Result>
  : T extends { readonly queryKey: infer Key extends QueryKey } ? Key
  : T extends { readonly all: infer Key extends QueryKey } ? Key
  : never
```

`QueryAbortSignal` is the environment's `AbortSignal` when one is declared (DOM, `@types/node`), and otherwise a minimal `{ aborted, reason }` shape.

`InferQueryKey<T>` checks for a tuple, then recurses through a function's return type, then looks for `queryKey` and `all` in that order. It resolves to `never` when none applies.

## Examples

```ts
import createQueryKeys, {
  canonicalizeKey,
  canonicalizeValue,
  matchesQueryKey,
  mergeQueryKeys,
  queryOptions,
  type InferQueryKey,
  type MatchQueryKeyOptions,
  type NormalizeIdsMode,
  type NormalizedPart,
  type NormalizedTuple,
  type QueryAbortSignal,
  type QueryFnContext,
  type QueryKey,
  type QueryKeyBuilder,
  type QueryKeyCreator,
  type QueryKeyOptions,
  type QueryKeyPart,
  type QueryKeyPrimitive,
  type QueryKeyTopic,
} from 'typed-query-keys'

const topic = 'users' satisfies QueryKeyTopic
const mode: NormalizeIdsMode = 'string'
const config: QueryKeyOptions<typeof mode> = { normalizeIds: mode }

type Root = QueryKeyBuilder<readonly ['users'], typeof mode>
const createDetails: QueryKeyCreator<readonly ['users'], QueryKeyBuilder<readonly ['users', 'detail'], typeof mode>, typeof mode> =
  (root: Root) => root.nest('detail')

const details = createQueryKeys(topic, createDetails, config)
const groups = mergeQueryKeys({ details, projects: createQueryKeys('projects') })
const id: QueryKeyPrimitive = 42
const filter: QueryKeyPart = { active: true }
const key: QueryKey = groups.details.make([id, filter])
const sorted = canonicalizeKey(key)
const copy = canonicalizeValue({ status: 'active', page: 1 })
const match: MatchQueryKeyOptions = { partialObjectMatch: false }
matchesQueryKey(sorted, details.all, match) // true

type Id = NormalizedPart<42, typeof mode> // string
type Parts = NormalizedTuple<readonly [42, true], typeof mode> // readonly [string, true]

const options = queryOptions({
  queryKey: details.one(42),
  queryFn: ({ queryKey: [, , userId] }) => userId,
  staleTime: 60_000,
})
type DetailKey = InferQueryKey<typeof options> // readonly ['users', 'detail', string]
type DetailContext = QueryFnContext<DetailKey>
```

[Builder guide](./guide.md) · [Canonicalization and matching](./canonicalization-and-matching.md) · [TanStack Query v5 integration](./tanstack-query.md)
