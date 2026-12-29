# typed-query-keys

[![CI](https://github.com/BlueHeartsWorkShop/typed-query-keys/actions/workflows/ci.yml/badge.svg)](https://github.com/BlueHeartsWorkShop/typed-query-keys/actions/workflows/ci.yml)
[![Docs](https://github.com/BlueHeartsWorkShop/typed-query-keys/actions/workflows/docs.yml/badge.svg)](https://blueheartsworkshop.github.io/typed-query-keys/ko/)
[![npm version](https://img.shields.io/npm/v/typed-query-keys)](https://www.npmjs.com/package/typed-query-keys)
[![MIT License](https://img.shields.io/badge/license-MIT-blue)](https://github.com/BlueHeartsWorkShop/typed-query-keys/blob/main/LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen)](https://www.npmjs.com/package/typed-query-keys?activeTab=dependencies)

[English](https://github.com/BlueHeartsWorkShop/typed-query-keys/blob/main/README.md) · [한국어 문서](https://blueheartsworkshop.github.io/typed-query-keys/ko/)

**런타임 의존성 0개**, **피어 의존성 0개**(~2.8 kB gzipped ESM, 프레임워크 중립)로 계층형 쿼리 키를 만들고 정규화하고 비교하는 TypeScript 라이브러리입니다. TypeScript 선언과 함께 ESM 및 CommonJS 듀얼 빌드를 제공합니다.

- `as const` 반복 없이 토픽, ID, 필터에서 읽기 전용 리터럴 튜플을 추론합니다.
- 스코프와 중첩 토픽 접두사(`nest`, `scope`, `.all`)를 재사용해 관련 캐시를 무효화합니다.
- 숫자/`bigint` ID를 선택적으로 문자열로 통일하고 일반 객체·배열을 결정적 순서로 정렬·깊은 동결합니다.
- `matchesQueryKey`로 쿼리 클라이언트 없이도 키를 비교합니다(반복 스택, 크로스 렐름·순환·DAG 안전).
- TanStack Query v5(React, Vue, Solid, Svelte, Angular), SWR, 커스텀 캐시 어디서나 사용할 수 있습니다.

## 설치

**Node.js >= 20**, **TypeScript >= 5.4** (`lib: ES2022`) 환경이 필요합니다.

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

## 선언형 YAML 스펙과 코드 생성

쿼리 키를 YAML로 한 번 선언하고 검증한 뒤, 런타임 의존성 없이 리터럴 튜플 추론을 유지하는 엄격한 TypeScript 코드를 생성할 수 있습니다.

```yaml
# query-keys.yaml
version: 1
defaults:
  normalizeIds: string
namespaces:
  users:
    keys:
      list:
        static: [active]
        filters:
          q: string?
          page: number?
      detail:
        params:
          id: number
    scopes:
      admin:
        keys:
          audit:
            static: [audit]
```

```sh
# 스펙 검증 (오류가 있으면 0이 아닌 코드로 종료)
typed-query-keys validate query-keys.yaml

# 타입이 적용된 쿼리 키 코드를 stdout 또는 파일로 생성
typed-query-keys generate query-keys.yaml -o src/query-keys.ts
```

```ts
import {
  createQueryKeysFromSpec,
  generateQueryKeysCode,
  parseQueryKeysYaml,
  validateQueryKeysSpec,
} from 'typed-query-keys/spec'

const spec = parseQueryKeysYaml(yamlSource) // 파싱과 검증을 함께 수행
const code = generateQueryKeysCode(spec)     // createQueryKeys/mergeQueryKeys 기반 타입 코드
const queryKeys = createQueryKeysFromSpec(spec)
```

에디터 자동완성과 CI 검사용 JSON Schema는 `schema/query-keys.schema.json`에 있습니다.

## 왜 `typed-query-keys`인가?

| | `typed-query-keys` | 수동 `as const` | `@lukemorales/query-key-factory` | `react-query-kit` |
| --- | --- | --- | --- | --- |
| **런타임 / 피어 의존성** | `0` / 없음 | `0` / 없음 | `0` / TanStack Query | `0` / React + TanStack |
| **프레임워크 중립** | 예 | 예 | TanStack Query | React 전용 |
| **`as const` 보일러플레이트 제거** | 예 | 아니오 | 예 | 예 |
| **깊은 동결 정규화 키** | 내장 | 수동 | 아니오 | 아니오 |
| **독립 접두사 매처** | `matchesQueryKey` | 수동 | TanStack 필터 | TanStack 필터 |
| **훅 자동 생성** | 아니오 | 아니오 | 아니오 | 예 |

자세한 비교(TanStack Query v5 `queryOptions`, `tRPC`/`ts-rest`, SWR, 동작 차이표, 마이그레이션 가이드)는 [비교 문서](https://blueheartsworkshop.github.io/typed-query-keys/ko/comparison)를 참고하세요.

## TanStack Query v5

빌더의 키를 TanStack Query 공식 `queryOptions`에 전달하면 `DataTag` 타입 추론을 유지하면서 훅과 캐시 메서드에서 같은 옵션을 재사용할 수 있습니다. 기본 해시에는 JSON 직렬화 가능한 값을 사용하고, `bigint` ID를 쓴다면 `normalizeIds: 'string'`을 켜세요.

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
| [비교](https://blueheartsworkshop.github.io/typed-query-keys/ko/comparison) | 수동 키, TanStack v5, 키 팩토리, RPC, SWR 및 마이그레이션 |
| [릴리스](https://blueheartsworkshop.github.io/typed-query-keys/ko/releasing) | OIDC Trusted Publishing |

## 프로젝트

[변경 이력](https://github.com/BlueHeartsWorkShop/typed-query-keys/blob/main/CHANGELOG.ko.md) · [기여 안내](https://github.com/BlueHeartsWorkShop/typed-query-keys/blob/main/CONTRIBUTING.md#%EA%B8%B0%EC%97%AC-%EC%95%88%EB%82%B4) · [보안 정책](https://github.com/BlueHeartsWorkShop/typed-query-keys/blob/main/SECURITY.md#%EB%B3%B4%EC%95%88-%EC%A0%95%EC%B1%85) · [MIT 라이선스](https://github.com/BlueHeartsWorkShop/typed-query-keys/blob/main/LICENSE)

## 엔지니어링 노트

설계 배경과 핵심 아키텍처 트레이드오프는 기술 블로그에서 자세히 다룹니다:

- [크로스 Realm 정규화와 프리픽스 트리 기반 타입 안전 쿼리 키](https://blueheartsworkshop.github.io/notes/typed-query-keys-canonicalization.html)
