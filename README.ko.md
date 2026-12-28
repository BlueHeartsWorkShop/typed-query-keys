# typed-query-keys

[![CI](https://github.com/BlueHeartsWorkShop/typed-query-keys/actions/workflows/ci.yml/badge.svg)](https://github.com/BlueHeartsWorkShop/typed-query-keys/actions/workflows/ci.yml)
[![Docs](https://github.com/BlueHeartsWorkShop/typed-query-keys/actions/workflows/docs.yml/badge.svg)](https://blueheartsworkshop.github.io/typed-query-keys/ko/)
[![npm version](https://img.shields.io/npm/v/typed-query-keys)](https://www.npmjs.com/package/typed-query-keys)
[![MIT License](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen)](https://www.npmjs.com/package/typed-query-keys?activeTab=dependencies)

[English](./README.md) · [한국어 문서](https://blueheartsworkshop.github.io/typed-query-keys/ko/)

런타임 의존성 없이 계층형 쿼리 키를 만들고 정규화하고 비교하는 TypeScript 라이브러리입니다. TypeScript 선언과 함께 ESM 및 CommonJS 빌드를 제공합니다.

- 토픽, ID, 필터에서 읽기 전용 리터럴 튜플을 추론합니다.
- 스코프와 중첩 토픽의 접두사를 재사용해 관련 캐시를 무효화합니다.
- 숫자 ID를 선택적으로 문자열로 통일하고 배열과 일반 객체를 정규화합니다.
- 독립 실행형 매처로 키를 비교하고 TanStack Query v5에서 키를 재사용합니다.

## 설치

Node.js 20 이상이 필요합니다. 예제는 TypeScript 5.7 이상을 기준으로 합니다.

```sh
pnpm add typed-query-keys
```

## 빠른 시작

```ts
import { createQueryKeys } from 'typed-query-keys'

const users = createQueryKeys('users')
const details = users.nest('detail')

details.one(42)                         // readonly ['users', 'detail', 42]
users.make(['list', { active: true }])  // readonly ['users', 'list', { readonly active: true }]
users.all                               // readonly ['users']
```

## TanStack Query v5

빌더의 키를 TanStack Query의 `queryOptions`에 전달하면 훅과 캐시 메서드에서 같은 옵션을 재사용할 수 있습니다. 기본 해시를 사용하는 키에는 JSON으로 직렬화할 수 있는 값을 넣으세요.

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

## 문서

| 페이지 | 내용 |
| --- | --- |
| [가이드](https://blueheartsworkshop.github.io/typed-query-keys/ko/guide) | 빌더, 스코프, ID 정규화 |
| [TanStack Query v5](https://blueheartsworkshop.github.io/typed-query-keys/ko/tanstack-query) | 훅, 캐시 연산, SSR |
| [정규화와 매칭](https://blueheartsworkshop.github.io/typed-query-keys/ko/canonicalization-and-matching) | 복사 동작과 일치 규칙 |
| [API 레퍼런스](https://blueheartsworkshop.github.io/typed-query-keys/ko/api) | 전체 함수와 타입 시그니처 |
| [비교](https://blueheartsworkshop.github.io/typed-query-keys/ko/comparison) | 직접 작성한 키와 다른 라이브러리 |
| [릴리스](https://blueheartsworkshop.github.io/typed-query-keys/ko/releasing) | OIDC Trusted Publishing |

## 프로젝트

[변경 이력](./CHANGELOG.ko.md) · [기여 안내](./CONTRIBUTING.md#기여-안내) · [보안 정책](./SECURITY.md#보안-정책) · [MIT 라이선스](./LICENSE)
