# API 레퍼런스

[English](./api.md)

## 함수

아래 시그니처는 `src/index.ts`에서 내보내는 공개 오버로드와 일치합니다.

```ts
export function createQueryKeys<const Topic extends QueryKeyTopic>(
  topic: Topic,
): QueryKeyBuilder<readonly [Topic], 'preserve'>

export function createQueryKeys<
  const Topic extends QueryKeyTopic,
  const TOptions extends QueryKeyOptions<NormalizeIdsMode | undefined> | undefined,
>(
  topic: Topic,
  options: TOptions,
): QueryKeyBuilder<readonly [Topic], ExtractNormalizeIdsMode<TOptions>>

export function createQueryKeys<const Topic extends QueryKeyTopic, T>(
  topic: Topic,
  creator: QueryKeyCreator<readonly [Topic], T, 'preserve'>,
): T

export function createQueryKeys<
  const Topic extends QueryKeyTopic,
  T,
  const TOptions extends QueryKeyOptions<NormalizeIdsMode | undefined> | undefined,
>(
  topic: Topic,
  creator: QueryKeyCreator<readonly [Topic], T, ExtractNormalizeIdsMode<TOptions>>,
  options: TOptions,
): T

export default createQueryKeys

export function mergeQueryKeys<const T extends Record<string, unknown>>(keys: T): Readonly<T>

export function canonicalizeKey<const T extends readonly unknown[]>(key: T): T
export function canonicalizeValue<const T>(value: T, seen?: WeakMap<object, unknown>): T

export function matchesQueryKey(
  queryKey: QueryKey,
  prefix: QueryKey,
  options?: MatchQueryKeyOptions,
): boolean

type ReadonlyQueryKey<TKey extends QueryKey> = TKey extends unknown[] ? readonly [...TKey] : TKey

type InlineQueryFn<TKey extends QueryKey> = (
  context: QueryFnContext<NoInfer<ReadonlyQueryKey<TKey>>>,
) => unknown

type IsValidReusableQueryFnMember<TFn, TKey extends QueryKey> =
  TFn extends symbol | undefined
    ? true
    : TFn extends (context: infer TContext) => unknown
      ? TContext extends { readonly queryKey: infer TExpectedKey extends QueryKey }
        ? TKey extends TExpectedKey
          ? 'signal' extends keyof TContext
            ? TContext extends { readonly signal?: infer TSignal }
              ? QueryAbortSignal extends TSignal
                ? true
                : false
              : false
            : true
          : false
        : false
      : false

type ValidateReusableQueryFn<TQueryFn, TKey extends QueryKey> =
  false extends IsValidReusableQueryFnMember<TQueryFn, TKey>
    ? { readonly queryFn: never }
    : unknown

type PreserveQueryFn<TOptions> = TOptions extends unknown
  ? 'queryFn' extends keyof TOptions
    ? TOptions extends { queryFn: infer F }
      ? { readonly queryFn: F }
      : TOptions extends { queryFn?: infer F }
        ? { readonly queryFn?: F }
        : unknown
    : unknown
  : never

export function queryOptions<
  const TKey extends QueryKey,
  TOptions,
  const TQueryFn extends InlineQueryFn<TKey> | symbol | undefined =
    | InlineQueryFn<TKey>
    | symbol
    | undefined,
>(
  options: TOptions & {
    queryKey: TKey
    queryFn?: TQueryFn
  },
  config?: { canonicalize?: boolean | undefined },
): Omit<TOptions, 'queryKey' | 'queryFn'> & { readonly queryKey: ReadonlyQueryKey<TKey> } & PreserveQueryFn<TOptions>

export function queryOptions<
  const TKey extends QueryKey,
  TOptions,
  const TQueryFn extends ((context: never) => unknown) | symbol | undefined =
    | ((context: never) => unknown)
    | symbol
    | undefined,
>(
  options: TOptions & {
    queryKey: TKey
    queryFn?: TQueryFn
  } & ValidateReusableQueryFn<TQueryFn, NoInfer<ReadonlyQueryKey<TKey>>>,
  config?: { canonicalize?: boolean | undefined },
): Omit<TOptions, 'queryKey' | 'queryFn'> & { readonly queryKey: ReadonlyQueryKey<TKey> } & PreserveQueryFn<TOptions>
```

- `createQueryKeys`와 기본 내보내기는 같은 함수입니다. 옵션의 기본값은 `normalizeIds: 'preserve'`와 `canonicalize: true`입니다. 생성 콜백을 전달하면 콜백의 반환값을 그대로 돌려줍니다.
- `mergeQueryKeys`는 전달받은 그룹 레코드를 얕게 복사하고 동결합니다.
- `canonicalizeKey`는 배열과 일반 객체를 재귀 복사한 뒤, 바깥 키 배열을 포함한 복사본을 깊게 동결합니다. `canonicalizeValue`는 동결 없이 같은 복사를 수행하며, 선택적으로 복사 과정에서 사용하는 `WeakMap`을 전달받습니다.
- `canonicalizeKey`, 빌더의 `make`, `queryOptions`(`canonicalize` 설정과 무관)는 배열이 아닌 키나 요소 목록을 받으면 `TypeError`를 던집니다.
- `matchesQueryKey`의 기본값은 `exact: false`, `partialObjectMatch: true`입니다. 정확 일치는 객체의 부분 일치 설정보다 우선합니다.
- `queryOptions`는 정확한 `queryKey` 타입과 추가 옵션을 유지합니다. 기본적으로 옵션을 얕게 복사하면서 키를 정규화합니다. `{ canonicalize: false }`를 전달하면 원래 옵션 객체를 반환합니다. 소비자가 `queryFn`을 호출하고 컨텍스트를 제공합니다.

## 내보낸 타입

```ts
export type QueryKeyTopic = string

export type QueryKeyPrimitive = string | number | bigint | boolean | null | undefined

export type QueryKeyPart = QueryKeyPrimitive | Record<string, unknown> | readonly unknown[] | object

export type QueryKey = readonly unknown[]

export type NormalizeIdsMode = 'preserve' | 'string'

type ResolvedNormalizeIdsMode<N extends NormalizeIdsMode | undefined> =
  N extends undefined ? 'preserve' : N

export type QueryKeyOptions<N extends NormalizeIdsMode | undefined = 'preserve'> =
  [N] extends ['string']
    ? ['string'] extends [N]
      ? { normalizeIds: 'string'; canonicalize?: boolean | undefined }
      : { normalizeIds?: N; canonicalize?: boolean | undefined }
    : { normalizeIds?: N; canonicalize?: boolean | undefined }

type ExtractNormalizeIdsMode<TOptions> =
  TOptions extends undefined
    ? 'preserve'
    : TOptions extends { readonly normalizeIds: infer N }
      ? ResolvedNormalizeIdsMode<Extract<N, NormalizeIdsMode | undefined>>
      : TOptions extends { readonly normalizeIds?: infer N }
        ? 'normalizeIds' extends keyof TOptions
          ? ResolvedNormalizeIdsMode<Extract<N, NormalizeIdsMode | undefined> | undefined>
          : 'preserve'
        : 'preserve'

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
  exact?: boolean | undefined
  partialObjectMatch?: boolean | undefined
}

export type QueryAbortSignal = typeof globalThis extends {
  AbortSignal: abstract new (...args: never[]) => infer Signal
}
  ? Signal
  : { readonly aborted: boolean; readonly reason?: unknown }

export interface QueryFnContext<TQueryKey extends QueryKey = QueryKey> {
  readonly queryKey: TQueryKey
  readonly signal: QueryAbortSignal
  readonly meta?: Record<string, unknown> | undefined
}

export type InferQueryKey<T> =
  T extends QueryKey ? T
  : T extends (...args: never[]) => infer Result ? InferQueryKey<Result>
  : T extends { readonly queryKey: infer Key extends QueryKey } ? Key
  : T extends { readonly all: infer Key extends QueryKey } ? Key
  : never
```

`QueryAbortSignal`은 환경에 `AbortSignal`이 선언되어 있으면(DOM, `@types/node`) 그 타입이고, 없으면 최소 형태인 `{ aborted, reason }`입니다.

`InferQueryKey<T>`는 튜플 자체, 함수의 반환 타입, `queryKey` 속성, `all` 속성 순으로 키를 찾습니다. 해당하는 형태가 없으면 `never`입니다.

## 예제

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

[빌더 가이드](./guide.ko.md) · [정규화와 매칭](./canonicalization-and-matching.ko.md) · [TanStack Query v5 연동](./tanstack-query.ko.md)
