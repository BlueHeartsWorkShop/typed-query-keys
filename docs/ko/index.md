---
layout: home
title: typed-query-keys
description: 계층형 쿼리 키를 만들고 정규화하고 비교하는 타입 안전 TypeScript 라이브러리
hero:
  name: typed-query-keys
  text: 타입 안전한 쿼리 키
  tagline: 계층형 키를 만들고 관련 캐시를 관리하세요. 런타임 의존성은 0개입니다.
  actions:
    - theme: brand
      text: 시작하기
      link: /ko/guide
    - theme: alt
      text: YAML 스펙
      link: /ko/yaml-spec
    - theme: alt
      text: API
      link: /ko/api
    - theme: alt
      text: GitHub
      link: https://github.com/BlueHeartsWorkShop/typed-query-keys
features:
  - title: 선언형 YAML 스펙
    details: 네임스페이스, 스코프, 파라미터, 필터를 YAML에 한 번 정의하고 추가 의존성 없이 검증·컴파일·타입 빌더 코드 생성을 수행합니다.
    link: /ko/yaml-spec
  - title: 리터럴 튜플 추론
    details: 토픽, ID, 필터를 읽기 전용 튜플의 정확한 타입으로 유지합니다.
  - title: 계층형 접두사
    details: 스코프와 중첩 토픽을 조합하고 공통 접두사로 관련 캐시를 무효화합니다.
  - title: 키 정규화와 매칭
    details: 일반 객체를 일관되게 복사하고 접두사 또는 정확 일치로 키를 비교합니다.
---

## 빠른 시작

```sh
pnpm add typed-query-keys
```

```ts
import { createQueryKeys } from 'typed-query-keys'

const users = createQueryKeys('users')
const details = users.nest('detail')

details.one(42)                         // readonly ['users', 'detail', 42]
users.make(['list', { active: true }])  // readonly ['users', 'list', { readonly active: true }]
users.all                               // readonly ['users']
```

## 선언형 YAML 빠른 시작

```yaml
version: 1
namespaces:
  users:
    keys:
      list:
        filters:
          active: boolean?
      detail:
        params:
          id: number
```

```sh
npx typed-query-keys validate ./query-keys.yaml
npx typed-query-keys generate ./query-keys.yaml -o ./src/query-keys.generated.ts
```

[YAML 스펙 가이드](/ko/yaml-spec) · [TanStack Query v5 연동](/ko/tanstack-query) · [정규화와 매칭](/ko/canonicalization-and-matching)
