# TanStack Query v5 통합

[English](./tanstack-query.md)

`typed-query-keys`는 키를 만들고, 조회·캐시·무효화는 TanStack Query가 담당합니다. 이 라이브러리는 TanStack Query를 가져오지 않으므로 `@tanstack/react-query`는 따로 설치하세요.

## 키와 옵션 정의

키와 옵션은 서버와 클라이언트 코드가 모두 가져올 수 있는 모듈에 둡니다.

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

## `queryOptions` 선택하기

이름이 같은 헬퍼가 두 개 있습니다.

| 헬퍼 | 사용하는 경우 |
| --- | --- |
| `@tanstack/react-query`의 `queryOptions` | TanStack Query를 사용할 때. 키에 데이터 타입을 표시하므로 `getQueryData`와 `setQueryData`가 타입을 추론합니다. |
| `typed-query-keys`의 `queryOptions` | TanStack 가져오기 없이 옵션을 만들 때. 키를 정규화하고 리터럴 튜플 타입을 유지하지만 데이터 타입 표시는 추가하지 않습니다. |

독립 헬퍼를 사용하면 컨텍스트 타입의 `signal`은 필수 속성으로 `QueryAbortSignal`(환경에 `AbortSignal`이 있으면 그 타입, 없으면 `{ readonly aborted: boolean; readonly reason?: unknown }`)로 지정되며, 캐시를 읽을 때 타입 인수를 직접 지정해야 합니다.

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

## `useQuery`와 `useSuspenseQuery`

```tsx
'use client'
import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { userOptions } from './queries/users'

export function UserName({ id }: { id: number }) {
  const { data, isPending, error } = useQuery(userOptions(id))
  if (isPending) return <p>불러오는 중…</p>
  if (error) return <p>{error.message}</p>
  return <p>{data.name}</p>
}

// <Suspense>와 에러 바운더리 안에서 렌더링하세요.
export function SuspenseUserName({ id }: { id: number }) {
  const { data } = useSuspenseQuery(userOptions(id))
  return <p>{data.name}</p> // data는 User이며 undefined가 아닙니다
}
```

## `prefetchQuery`와 `ensureQueryData`

```ts
import type { QueryClient } from '@tanstack/react-query'
import { userOptions } from './queries/users'

export async function warmUser(client: QueryClient, id: number) {
  // 캐시를 채웁니다. void로 완료되며 조회 오류를 던지지 않습니다.
  await client.prefetchQuery(userOptions(id))
}

export async function loadUser(client: QueryClient, id: number) {
  // 캐시 데이터를 반환하거나 새로 조회합니다. 조회 오류는 reject됩니다.
  return client.ensureQueryData(userOptions(id))
}
```

`ensureQueryData`는 데이터가 stale 상태여도 캐시 값을 반환합니다. `revalidateIfStale: true`를 전달하면 백그라운드에서 다시 조회합니다.

## `invalidateQueries`

### 접두사로 무효화

대부분은 접두사 키만으로 충분합니다.

```ts
client.invalidateQueries({ queryKey: userKeys.all })                       // 모든 users 쿼리
client.invalidateQueries({ queryKey: userKeys.lists })                     // 모든 목록
client.invalidateQueries({ queryKey: userKeys.list({ active: true }) })    // 필터에 active: true가 있는 목록
client.invalidateQueries({ queryKey: userKeys.detail(42), exact: true })   // 항목 하나
```

### predicate와 `matchesQueryKey`

객체를 더 엄격하게 비교하거나 여러 조건을 결합할 때는 predicate를 사용하세요.

```ts
import { matchesQueryKey } from 'typed-query-keys'
import { userKeys } from './queries/users'

// 필터가 { active: true }인 항목만. { active: true, page: 2 }는 제외합니다.
client.invalidateQueries({
  predicate: (query) =>
    matchesQueryKey(query.queryKey, userKeys.list({ active: true }), { partialObjectMatch: false }),
})

// 목록과 상세만 포함하고 다른 users 쿼리는 제외합니다.
client.invalidateQueries({
  predicate: (query) =>
    matchesQueryKey(query.queryKey, userKeys.lists) ||
    matchesQueryKey(query.queryKey, userKeys.details),
})
```

`matchesQueryKey`와 TanStack의 `queryKey` 필터는 동작이 완전히 같지 않습니다. 예를 들어 `matchesQueryKey`는 중첩 배열의 길이가 같아야 합니다. [정규화와 매칭](./canonicalization-and-matching.ko.md)을 참고하세요.

## `setQueryData`와 `getQueryData`

데이터 타입이 함께 전달되도록 TanStack의 `queryOptions`에서 키를 가져오세요.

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

두 메서드는 키가 정확히 일치하는 항목을 대상으로 합니다. `userKeys.details` 같은 접두사를 전달해도 모든 상세 항목이 갱신되지는 않으므로, 그럴 때는 `setQueriesData`나 `getQueriesData`를 사용하세요. 캐시 데이터는 불변으로 갱신합니다. 낙관적 업데이트에서는 진행 중인 조회가 값을 덮어쓰지 않도록 쓰기 전에 `cancelQueries`도 호출하세요.

## Next.js App Router SSR

서버에서는 요청마다 새 `QueryClient`를 만들고, 브라우저에서는 하나를 재사용합니다.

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

루트 레이아웃에서 `children`을 `<Providers>`로 감쌉니다. 그런 다음 Server Component에서 prefetch하고 캐시를 dehydrate합니다.

```tsx
// app/users/[id]/page.tsx
import { dehydrate, HydrationBoundary } from '@tanstack/react-query'
import { userOptions } from '../../../queries/users'
import { getQueryClient } from '../../get-query-client'
import { UserName } from './user-name' // 위의 Client Component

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

서버와 클라이언트는 같은 키를 만들어야 합니다. 위 예제는 양쪽 모두 숫자를 전달합니다. 레지스트리에서 `normalizeIds: 'string'`을 사용하지 않으면 `'42'`와 `42`는 서로 다른 키입니다. 위의 `params` 타입은 Next.js 15 이상 기준입니다.

## `InferQueryKey`

`InferQueryKey<T>`는 튜플, 키나 옵션을 반환하는 함수, `queryKey`가 있는 객체, `all`이 있는 빌더에서 키 타입을 추출합니다.

```ts
import type { InferQueryKey } from 'typed-query-keys'
import { userKeys, userOptions } from './queries/users'

type DetailKey = InferQueryKey<typeof userKeys.detail> // readonly ['users', 'detail', number]
type OptionsKey = InferQueryKey<typeof userOptions>    // 상세 키 타입
type RootKey = InferQueryKey<typeof userKeys>          // readonly ['users']
```

## 키에 넣는 값

TanStack의 기본 해시를 사용한다면 키 값을 JSON으로 직렬화할 수 있게 유지하세요. `bigint` ID는 문자열로 바꾸고, 날짜·Map·Set은 명시적인 형태로 표현합니다. [캐시 키 호환성](./canonicalization-and-matching.ko.md)을 참고하세요.

## YAML 스펙으로 키 생성하기

쿼리 키 레지스트리를 YAML에 선언형으로 정의하고 TanStack Query용 타입 빌더를 생성할 수 있습니다.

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

전체 스키마, 검증 API, CLI 레퍼런스는 [YAML 스펙 가이드](./yaml-spec.ko.md)를 참고하세요.

[빌더 가이드](./guide.ko.md) · [API 레퍼런스](./api.ko.md) · [비교](./comparison.ko.md)
