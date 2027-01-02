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

## YAML 선언적 스펙 API

`./spec` 패키지에서 다음 유틸리티를 가져옵니다:

```ts
import {
  parseQueryKeysYaml,
  validateQueryKeysSpec,
  createQueryKeysFromSpec,
  generateQueryKeysCode,
  type QueryKeysSpec,
  type QueryNamespaceSpec,
  type QueryKeyEntrySpec,
  type SpecValidationIssue,
} from 'typed-query-keys/spec'

// YAML 스펙 문자열을 파싱하고 검증합니다.
const spec = parseQueryKeysYaml(yamlString)

// 스펙 객체를 엄격히 검증합니다 (실패 시 QueryKeysSpecErrorthrow)
const validated = validateQueryKeysSpec(spec)

// 검증된 스펙으로부터 쿼리 키를 빌드합니다.
const keys = createQueryKeysFromSpec(spec)

// 스펙으로부터 TypeScript 코드를 생성합니다.
const code = generateQueryKeysCode(spec)
```

### `parseQueryKeysYaml(yaml: string): QueryKeysSpec`

YAML 문자열을 `QueryKeysSpec` 객체로 파싱하며, 내부에서 검증자를 실행합니다. 프로토타입 오염 보호(``__proto__``, `constructor`, `prototype` 키 금지)와 깊이 제한(최대 16레벨)이 있는 제로 의존성 YAML 부분 파서입니다.

### `validateQueryKeysSpec(input: unknown): QueryKeysSpec`

`QueryKeysSpec` 객체를 엄격히 검증합니다. 다음을 확인합니다:
- 프로토타입 오염 키 금지 (`__proto__`, `constructor`, `prototype`)
- 최대 중첩 깊이 (16 레벨)
- 각 레벨의 알 수 없는 키
- Invalid `normalizeIds` 값 (`preserve` | `string`)
- Invalid `canonicalize` boolean 값
- Invalid 토픽 문자열
- Invalid 네임스페이스 이름 (식별자여야 함)
- Invalid 파람 유형 (`string`, `number`, `boolean`, `string?`, `number?`, `boolean?`, `unknown`)
- 중복 키 및 네임스페이스 이름

### `generateQueryKeysCode(spec: QueryKeysSpec): string`

검증된 스펙으로부터 리터럴 보존 TypeScript 코드를 생성합니다. Generated code exports query key factories and merge functions, preserving the exact literal tuple types from the spec.

### `./spec` 패키지 내보내기

`./spec` 서브패스 내보내기는 다음과 같습니다:

```ts
import {
  parseQueryKeysYaml,
  validateQueryKeysSpec,
  createQueryKeysFromSpec,
  generateQueryKeysCode,
} from 'typed-query-keys/spec'
```

### JSON Schema

프로젝트는 `schema/query-keys.schema.json`([게시본](https://blueheartsworkshop.github.io/typed-query-keys/schema/query-keys.schema.json))에 JSON Schema Draft 2020-12 정의를 포함하고 있습니다. 편집기 자동완성과 검증을 위해 `version`, `defaults`, 및 `namespaces`가 포함된 전체 스펙 구조를 다루며, `keys`와 `scopes`의 중첩도 지원합니다. 프로토타입 오염 키를 금지합니다.

## CLI

`typed-query-keys` CLI는 두 가지 서브커맨드를 제공합니다:

- `typed-query-keys validate <yaml-file>` - YAML 스펙 파일을 검증하고, 성공 시 0, 검증 오류 시 비0 종료 코드로 종료
- `typed-query-keys generate <input.yaml> [-o <out.ts>]` - YAML 스펙 파일로부터 TypeScript 코드를 생성합니다 (`--output`도 가능)

두 서브커맨드 모두 파일 경로를 받으며 stdin은 읽지 않습니다. `generate`는 `-o`로 출력 파일을 지정하지 않으면 stdout에 씁니다.

[빌더 가이드](./guide.ko.md) · [정규화와 매칭](./canonicalization-and-matching.ko.md) · [TanStack Query v5 연동](./tanstack-query.ko.md)
