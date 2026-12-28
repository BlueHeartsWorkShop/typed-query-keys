# 비교

[English](./comparison.md)

쿼리 키 관리는 단순한 `as const` 튜플부터 풀스택 RPC 프레임워크까지 여러 계층에서 해결할 수 있습니다. `typed-query-keys`는 런타임·피어 의존성 없이 **프레임워크 중립적인 키 생성, 정규화, 매칭**에만 집중합니다.

> 아래 패키지 정보는 2026년 12월 기준 배포 매니페스트(`@lukemorales/query-key-factory@1.3.4`, `react-query-kit@3.4.1`, `@tanstack/react-query@5.109.0`, `swr@2.5.1`)를 확인해 작성했습니다. 도입 전 각 프로젝트의 최신 릴리스 노트를 확인하세요.

## 기능 비교표

| 항목 | `typed-query-keys` | 수동 `as const` + TanStack `queryOptions` | [`@lukemorales/query-key-factory`](https://github.com/lukemorales/query-key-factory) | [`react-query-kit`](https://github.com/liaoliao666/react-query-kit) | [`tRPC`](https://trpc.io/) / [`ts-rest`](https://ts-rest.com/) / 코드젠 | [`SWR`](https://swr.vercel.app/) 키 패턴 |
| --- | --- | --- | --- | --- | --- | --- |
| **핵심 범위** | 키 생성, 정규화, 매칭 | 완전한 수동 제어 + TanStack 네이티브 옵션 | 선언형 키·쿼리 스토어 | 재사용 가능한 타입 안전 쿼리·뮤테이션 훅 | 엔드투엔드 API 계약 및 키 자동 생성 | SWR 내장 키 규칙 |
| **런타임 의존성** | **0개** | **0개** | **0개** | **0개** | 프레임워크·라우터 스택 | `dequal`, `use-sync-external-store` |
| **피어 의존성** | **없음** | `@tanstack/*-query` | `@tanstack/query-core`, `@tanstack/react-query` | `@tanstack/react-query` | React / TanStack / API 서버 | `react` |
| **프레임워크 지원** | **무관** (React, Vue, Solid, Svelte, Angular, Node) | 모든 TanStack Query 어댑터 | TanStack Query (v4/v5) | React 전용 | 어댑터 의존 | React 전용 |
| **패키지 크기** | ~2.8 kB gzipped ESM (의존성 0) | 추가 0 B | ~107 kB unpacked | ~347 kB unpacked | 전체 클라이언트·라우터 계층 | SWR 본체에 포함 |
| **읽기 전용 리터럴 튜플** | 자동 추론 (`as const` 불필요) | 팩토리마다 `as const` 수동 작성 | 선언에서 추론 | 기본 키 + 변수로 조합 | 프로시저 경로에서 자동 생성 | 수동 튜플·문자열·객체 |
| **계층 접두사 재사용** | `nest`, `scope`, `.all` | 수동 전개(`...`) 규칙 | 중첩 및 `_def` 접두사 | 라우터 스타일 그룹 | 프로시저 경로 접두사 | 수동 배열·문자열 규칙 |
| **ID 정규화** | 내장 (`normalizeIds: 'string'`) | 팩토리마다 수동 처리 | 수동 | 수동 | 스키마 기반 | 수동 |
| **정규화·깊은 동결 복사** | 내장 (기본 활성화, 반복 스택) | 수동 (TanStack은 조회 시 해시) | 미제공 | 미제공 | 해당 없음 | SWR 조회 시 `stableHash` |
| **독립 접두사 매처** | `matchesQueryKey` (`QueryClient` 불필요) | 직접 구현 / `partialMatchKey` | TanStack 필터 사용 | TanStack 필터 사용 | TanStack / 클라이언트 유틸 | SWR `mutate(matcher)` |
| **옵션 헬퍼 및 `DataTag`** | 독립 `queryOptions` (`skipToken` 지원, `DataTag` 없음) | 공식 `queryOptions` (**`DataTag` 포함**) | 쿼리 정의에 `queryFn` 포함 | 생성된 훅의 `getOptions` | 내장 `queryOptions` / 훅 | SWR 설정 옵션 |
| **훅·뮤테이션 자동 생성** | 없음 | 없음 | 없음 | **있음** (쿼리·뮤테이션·무한·미들웨어) | **있음** | 내장 `useSWR` |
| **최소 TypeScript** | TS >= 5.4 (`lib: ES2022`) | TS >= 4.7 (TanStack v5) | TS >= 4.7 | TS >= 4.7 | TS >= 5.0 | TS >= 4.7 |

## 동일 도메인 코드 비교

같은 `users` 도메인(필터 목록, ID 상세, 캐시 무효화, `useQuery`)을 네 가지 방식으로 작성한 비교입니다.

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

// 사용
const { data } = useQuery(userDetailOptions(42))
queryClient.invalidateQueries({ queryKey: userKeys.details })
```

### 2. 수동 `as const` + TanStack Query v5 `queryOptions`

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

추가 의존성이 전혀 없어 작은 앱에는 이것만으로 충분합니다. 대신 팩토리마다 전개 연산과 `as const`가 반복되고, 키 배열이 기본적으로 가변이며, ID 타입 통일 같은 규칙을 코드 리뷰에 의존해야 합니다.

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

// 사용
const { data } = useQuery(users.detail(42))
queryClient.invalidateQueries({ queryKey: users.detail._def })
```

키와 `queryFn`을 하나의 선언형 스토어에 함께 두고 `_def` 접두사로 무효화하려는 팀에 잘 맞습니다. 다만 TanStack Query 피어 의존성에 결합되고 라이브러리가 정한 스토어 구조를 따라야 합니다.

### 4. `react-query-kit`

```ts
import { createQuery } from 'react-query-kit'

export const useUser = createQuery({
  queryKey: ['users', 'detail'],
  fetcher: (variables: { id: number }, { signal }) => fetchUser(variables.id, signal),
})

// 사용
const { data } = useUser({ variables: { id: 42 } })
queryClient.invalidateQueries({ queryKey: useUser.getKey() })
```

React 팀에서 커스텀 훅(`useUser`, 무한 쿼리, 뮤테이션, 미들웨어)을 표준화해 바로 생성하려는 경우에 적합합니다. `typed-query-keys`는 의도적으로 훅을 생성하지 않아 프레임워크 중립성을 유지하고 TanStack Query 호출을 명시적으로 남깁니다.

### 5. 엔드투엔드 타입 RPC / 코드젠 (`tRPC`, `ts-rest`, `oRPC`, OpenAPI)

공유 라우터나 OpenAPI/GraphQL 스키마에서 쿼리 키와 옵션을 자동 생성하는 경우(예: `trpc.users.detail.queryOptions({ id: 42 })`, `trpc.users.pathFilter()`)에는 **별도 키 빌더가 거의 필요 없습니다.** 자동 생성 계약 바깥의 커스텀 REST 엔드포인트나 클라이언트 전용 캐시에만 `typed-query-keys`를 선택적으로 쓰면 됩니다.

### 6. `SWR`

SWR은 문자열·튜플·객체·조건부 falsy 키(`() => id ? ['users', id] : null`)를 지원하며 내부 `stableHash`로 키를 해시합니다. SWR에서도 동결·정규화된 튜플을 만들거나(`useSWR(id ? userKeys.detail(id) : null, fetcher)`), 전역 `mutate((key) => Array.isArray(key) && matchesQueryKey(key, userKeys.details))`의 매처로 `typed-query-keys`를 활용할 수 있습니다.

## TanStack Query 코어와의 동작 차이

TanStack Query 자체의 `hashKey`·`partialMatchKey`와 `typed-query-keys`의 `canonicalizeKey`·`matchesQueryKey`는 다음 항목에서 차이가 있습니다.

| 동작 항목 | `typed-query-keys` (`canonicalizeKey` / `matchesQueryKey`) | TanStack Query 코어 (`hashKey` / `partialMatchKey`) |
| --- | --- | --- |
| **일반 객체 키 순서** | 키 생성 시점에 결정적 정렬, `Object.keys()` 순서 고정 | `JSON.stringify` 해시 시점에 정렬 |
| **불변성** | 일반 배열·객체를 재귀적으로 깊은 동결(`Object.freeze`) | 입력 배열·객체가 가변 상태 유지 |
| **중첩 배열 비교** | 접두사 모드에서도 길이와 순서를 엄격히 비교 | `partialMatchKey`는 패턴 길이만큼만 부분 비교 |
| **`Date` 및 `RegExp`** | 값 동등성(타임스탬프 / source + flags), 크로스 렐름 지원 | `hashKey`에서 `Date`는 ISO 문자열, `RegExp`는 `{}`로 직렬화 |
| **`-0` 및 `NaN`** | SameValueZero (`-0 === +0`, `NaN === NaN`) | `JSON.stringify`에서 `NaN`이 `null`로 변환 |
| **`bigint`** | 안전하게 보존하거나 `normalizeIds: 'string'`으로 문자열 통일 | 기본 `JSON.stringify` `hashKey`에서 `TypeError` 발생 (정규화 또는 커스텀 `queryKeyHashFn` 필요) |
| **희소 배열 홀(hole)** | 홀 보존, 홀과 명시적 `undefined`를 구분 | `JSON.stringify`에서 홀이 `null`로 변환 |
| **`Map`, `Set`, `URL`, `TypedArray`, 클래스** | 참조 그대로 보존(동결 안 함, 참조 동일성 비교) | 대부분 `hashKey`에서 `{}`로 직렬화 |
| **순환 참조 및 깊은 그래프** | 반복 스택 탐색 + 공귀납(coinductive) 매칭 (스택 오버플로·DAG 폭증 방지) | 순환 구조에서 `JSON.stringify` 예외 발생 |

## 마이그레이션 가이드

### 수동 `as const` 팩토리에서 이전

반환 튜플 형태가 완전히 같으므로 `useQuery`나 `invalidateQueries` 호출부를 건드리지 않고 도메인 파일 단위로 점진 이전할 수 있습니다.

```ts
// 이전
export const userKeys = {
  all: ['users'] as const,
  detail: (id: number) => [...userKeys.all, 'detail', id] as const,
}

// 이후 (동일한 튜플 형태를 그대로 대체)
export const userKeys = createQueryKeys('users', (root) => ({
  all: root.all,
  detail: (id: number) => root.nest('detail').one(id),
}))
```

### `@lukemorales/query-key-factory`에서 이전

1. `createQueryKeys('users', { ... })`를 빌더 콜백 형태로 바꾸고 `queryFn`은 TanStack Query v5의 공식 `queryOptions(...)`로 옮깁니다.
2. `._def` 무효화 접두사를 `.all` (또는 중첩 빌더의 `.all`)로 바꿉니다.
3. `mergeQueryKeys(users, posts)`를 `mergeQueryKeys({ users, posts })`로 바꿉니다.

### `react-query-kit`에서 이전

기존 커스텀 훅을 유지한 채 키 정의만 먼저 `typed-query-keys`로 추출하고, 이후 바닐라 TanStack Query v5 `queryOptions`나 비-React 모듈(SSR 로더, Vue/Solid/Svelte, 워커)로 확장할 때 점진 전환할 수 있습니다.

## `typed-query-keys`가 잘 맞는 경우

- **의존성 0개 · 프레임워크 중립.** React, Vue, Solid, Svelte, Angular, SSR 로더, Node/워커 간에 하나의 키 레지스트리를 공유할 때.
- **`as const` 반복 없는 강력한 튜플 추론.** `nest`와 `scope`가 접두사 중복을 없애고 `normalizeIds`·`canonicalize` 옵션을 자동 상속합니다.
- **방어적 런타임 보장.** 반환 키가 깊게 동결되어 호출부 변이에 안전하고, 크로스 렐름·대형 희소 배열·다이아몬드 DAG 같은 극단 입력에서도 안전하게 동작합니다.
- **독립 매처.** `QueryClient` 없이 단위 테스트, 커스텀 캐시, SWR `mutate` 조건자, WebSocket 무효화 라우터에서 `matchesQueryKey`를 바로 쓸 수 있습니다.

## `typed-query-keys`를 쓰지 않는 편이 나은 경우

- **`tRPC`, `ts-rest`, `oRPC`, OpenAPI/GraphQL 코드젠**으로 API 스키마에서 쿼리 키와 옵션을 이미 자동 생성하고 있는 경우.
- **쿼리가 몇 개뿐인 소규모 앱**으로, 수동 `as const` + TanStack Query v5 `queryOptions`만으로 충분한 경우.
- **커스텀 훅·뮤테이션·무한 쿼리·미들웨어 자동 생성**까지 한 번에 원하는 경우 (`react-query-kit` 권장).
- **단일 헬퍼 하나로 키 생성과 TanStack `DataTag`(`getQueryData` 반환 타입 추론)**를 동시에 얻고 싶은 경우 — 키는 `typed-query-keys`로 만들고 TanStack 공식 `queryOptions`에 넘기세요.
- **키 안에 거대한 가변 그래프나 비-JSON 인스턴스(`Map`, `Set`, `URL`, `TypedArray`)**가 들어가 복사·동결 비용이 부담되거나 `Map`/`Set`의 구조적 동등성 비교가 필요한 경우.

[TanStack Query v5 통합](./tanstack-query.ko.md) · [정규화와 매칭](./canonicalization-and-matching.ko.md) · [가이드](./guide.ko.md)
