# typed-query-keys

[![npm 버전](https://img.shields.io/npm/v/typed-query-keys)](https://www.npmjs.com/package/typed-query-keys)
[![CI](https://github.com/BlueHeartsWorkShop/typed-query-keys/actions/workflows/ci.yml/badge.svg)](https://github.com/BlueHeartsWorkShop/typed-query-keys/actions/workflows/ci.yml)
[![MIT 라이선스](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md)

쿼리 키를 생성하고, 객체 속성 순서를 정규화하고, 키 간 일치 여부를 확인하는 순수 TypeScript 패키지입니다. 런타임 의존성이 없으며 ESM과 CommonJS 빌드 및 타입 선언을 제공합니다.

- 토픽, ID, 필터에서 읽기 전용 리터럴 튜플을 추론합니다.
- 계층형 키를 구성하고 쿼리 무효화에 공통 접두사를 재사용합니다.
- 숫자 ID를 문자열로 변환하고 일반 객체의 속성 순서를 정규화할 수 있습니다.
- TanStack Query v5에서 재사용할 옵션을 만들고 쿼리 함수에서 `queryKey` 타입을 추론합니다.

## 설치

Node.js 20 이상이 필요합니다. 예제는 TypeScript 5.7 이상을 사용합니다.

```sh
pnpm add typed-query-keys
```

## 빠른 시작

```ts
import createQueryKeys from 'typed-query-keys'

const users = createQueryKeys('users')

users.all                             // readonly ['users']
users.topic                           // users.all과 같은 튜플
users.one(42)                         // readonly ['users', 42]
users.make(['list', { active: true }]) // readonly ['users', 'list', { readonly active: true }]
```

## API

### `createQueryKeys(topic, options?)`

문자열 토픽으로 빌더를 만듭니다. 생성한 키 튜플은 모두 `Object.freeze`로 동결합니다. 기본 내보내기와 이름 있는 내보내기는 같은 함수입니다.

| 빌더 멤버 | 반환값 |
| --- | --- |
| `all`, `topic` | 같은 접두사 튜플 |
| `one(id)` | 접두사에 값 하나를 추가한 튜플 |
| `make(parts)` | 접두사에 전달받은 배열의 요소들을 추가한 튜플 |
| `scope(...parts)` | 전달받은 요소들을 접두사에 추가한 빌더 |
| `nest(subTopic)` | 문자열 하위 토픽을 접두사에 추가한 빌더 |
| `nest(subTopic, creator)` | 하위 빌더를 전달받은 `creator`의 반환값 |

`createQueryKeys(topic, creator, options?)`를 사용하면 루트 빌더로 키 모음 객체를 구성하여 반환할 수 있습니다. 루트 옵션은 `scope`와 `nest`에서 그대로 적용됩니다.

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

| 옵션 | 동작 |
| --- | --- |
| `normalizeIds: 'preserve' \| 'string'` | 기본값은 `'preserve'`입니다. `'string'`을 사용하면 `one`, `make`, `scope`에서 키에 직접 추가하는 `number`와 `bigint`를 문자열로 변환합니다. 객체나 배열 안의 값은 기존 타입을 유지합니다. |
| `canonicalize: boolean` | 기본값은 `true`입니다. `false`를 전달하면 키에 포함된 객체와 배열의 참조를 그대로 사용합니다. |

```ts
const users = createQueryKeys('users', { normalizeIds: 'string' })
users.one(42)  // ['users', '42'], 타입은 readonly ['users', string]
users.one(42n) // ['users', '42']
```

### `canonicalizeKey(key)`와 `canonicalizeValue(value)`

입력 타입을 유지하며 배열과 일반 객체를 재귀적으로 복사합니다. 열거 가능한 문자열 속성 키는 사전순으로 정렬합니다. 정수 인덱스 키의 열거 순서에는 JavaScript의 규칙이 적용됩니다. 배열 요소 순서와 복사본 내부의 순환 및 공유 참조를 유지합니다. Date, RegExp, Map, Set과 기타 클래스 인스턴스의 참조 및 원시 값은 그대로 사용합니다. `canonicalizeKey`는 반환하는 최상위 튜플을 동결합니다.

```ts
import { canonicalizeKey } from 'typed-query-keys'

const key = canonicalizeKey(['users', { status: 'active', page: 2 }])
// ['users', { page: 2, status: 'active' }]
```

### `matchesQueryKey(queryKey, prefix, options?)`

기본적으로 최상위 배열의 접두사를 비교합니다. 일반 객체는 순서와 관계없이 열거 가능한 자체 속성을 재귀적으로 비교합니다. 접두사에는 객체 속성의 일부만 지정할 수 있습니다. 중첩 배열은 길이와 요소 순서를 비교합니다. 원시 값은 `Object.is`로, Date는 타임스탬프로, RegExp는 패턴과 플래그로 비교합니다. 기타 클래스 인스턴스에는 참조 비교를 적용합니다.

- `exact: true`는 전체 키와 중첩 객체의 모든 속성이 일치해야 합니다.
- `partialObjectMatch: false`는 최상위 접두사 비교를 허용하며 객체 속성은 모두 일치해야 합니다.

```ts
import { matchesQueryKey } from 'typed-query-keys'

const key = ['users', { page: 2, status: 'active' }, 'list']
matchesQueryKey(key, ['users', { status: 'active' }]) // true
matchesQueryKey(key, ['users', { status: 'active' }], { partialObjectMatch: false }) // false
matchesQueryKey(key, ['users'], { exact: true }) // false
```

### `queryOptions(options, config?)`

`options.queryKey`의 읽기 전용 리터럴 튜플 타입을 유지하고 `QueryFnContext`를 통해 `queryFn`에 전달합니다. `staleTime`, `enabled`, `select` 등 추가 필드도 보존합니다. 기본적으로 쿼리 키를 정규화한 옵션 객체의 얕은 복사본을 반환합니다. 두 번째 인수로 `{ canonicalize: false }`를 전달하면 원본 옵션 객체를 반환합니다.

### `mergeQueryKeys(groups)`

키 모음 객체나 빌더를 하나의 객체로 묶습니다. 그룹의 이름과 타입을 유지하며 입력 객체를 얕게 복사해서 동결합니다.

```ts
import { createQueryKeys, mergeQueryKeys } from 'typed-query-keys'

const keys = mergeQueryKeys({
  users: createQueryKeys('users'),
  projects: createQueryKeys('projects'),
})

keys.projects.one(10) // readonly ['projects', 10]
```

### 내보내는 타입

| 타입 | 용도 |
| --- | --- |
| `QueryKeyTopic`, `QueryKeyPrimitive`, `QueryKeyPart`, `QueryKey` | 토픽, 키에 포함할 값, 읽기 전용 키 배열 |
| `NormalizeIdsMode`, `QueryKeyOptions`, `NormalizedPart`, `NormalizedTuple` | 빌더 설정 및 정규화된 요소와 튜플 타입 |
| `QueryKeyBuilder`, `QueryKeyCreator` | 타입이 지정된 접두사를 사용하는 빌더와 생성 콜백 |
| `MatchQueryKeyOptions`, `QueryFnContext` | 비교 옵션 및 쿼리 키 타입을 포함하는 함수 컨텍스트 |
| `InferQueryKey<T>` | 튜플, 키를 반환하는 함수, 빌더, 쿼리 옵션 객체에서 키 타입 추출 |

## TanStack Query v5

옵션 객체는 `useQuery`와 `prefetchQuery`에서 재사용할 수 있습니다. 같은 그룹의 쿼리를 무효화하려면 빌더의 접두사를 사용합니다. TanStack Query의 기본 해시를 사용하는 키는 JSON으로 직렬화할 수 있어야 합니다. [TanStack Query 키 문서](https://tanstack.com/query/v5/docs/framework/react/guides/query-keys)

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

캐시에서 데이터를 읽을 때 키로부터 데이터 타입도 추론하려면 TanStack Query가 제공하는 `queryOptions` 헬퍼로 옵션을 감싸면 됩니다. [TanStack Query 옵션 문서](https://tanstack.com/query/v5/docs/framework/react/guides/query-options)

## 개발

```sh
pnpm install
pnpm check
```

## 라이선스

[MIT](LICENSE)
