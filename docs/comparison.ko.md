# 비교

[English](./comparison.md)

네 가지 방식은 겹치는 문제를 서로 다른 수준에서 해결합니다. `typed-query-keys`는 키와 매칭을 다루고, 쿼리 라이브러리들은 쿼리 선언까지 지원합니다. 외부 라이브러리의 기능은 버전에 따라 달라지므로 결정하기 전에 각 프로젝트의 문서를 확인하세요.

## 기능 비교표

| | `typed-query-keys` | 직접 작성한 배열 | [`@lukemorales/query-key-factory`](https://github.com/lukemorales/query-key-factory) | [`react-query-kit`](https://github.com/liaoliao666/react-query-kit) |
| --- | --- | --- | --- | --- |
| 주된 목적 | 키 생성과 매칭 | 완전한 제어 | 선언형 키·쿼리 스토어 | 재사용 가능한 쿼리·뮤테이션 훅 |
| 런타임 의존성 | 없음 | 없음 | 패키지 매니페스트 확인 | 패키지 매니페스트 확인. TanStack Query와 함께 사용 |
| 리터럴 튜플 타입 | 빌더가 추론 | `as const` 사용 | 선언에서 추론 | 선언한 키와 변수로 키 구성 |
| 계층 구조 | `nest`, `scope` | 팀 규칙 | 중첩·컨텍스트 쿼리 | router 방식의 그룹 |
| 정규화한 키 복사 | 내장, 기본 활성화 | 직접 구현 | 주요 기능 아님 | 주요 기능 아님 |
| 독립 접두사 매처 | `matchesQueryKey` | 직접 구현 | TanStack 필터 사용 | TanStack 필터 사용 |
| 옵션 헬퍼 | TanStack 가져오기 없는 `queryOptions` | TanStack의 `queryOptions` | 쿼리 정의에 `queryFn` 포함 가능 | 생성된 훅의 `getOptions` |
| 훅 생성 | 없음 | 없음 | 없음 | 있음 |

## 직접 작성한 쿼리 키 배열

```ts
const userKeys = {
  all: ['users'] as const,
  detail: (id: number) => [...userKeys.all, 'detail', id] as const,
}
```

의존성이 필요 없고 작은 애플리케이션에는 이것으로 충분한 경우가 많습니다. TanStack Query는 이미 일반 객체의 속성을 안정된 순서로 해시하고 접두사로 필터링합니다. 대신 팩토리마다 전개 연산과 `as const`를 반복해야 하고, ID 타입 같은 규칙은 리뷰에 의존합니다. `typed-query-keys`는 빌더와 `normalizeIds`로 이를 처리하지만, 의존성과 API가 하나 늘어납니다.

## `@lukemorales/query-key-factory`

기능의 키와, 원한다면 쿼리 함수까지 하나의 객체로 선언하는 라이브러리입니다. 무효화용 접두사를 제공하고 여러 기능을 스토어로 합칠 수 있습니다. 키와 조회 함수를 선언형으로 함께 두고 라이브러리가 만드는 구조를 따르려는 경우에 적합합니다.

`typed-query-keys`는 평범한 튜플을 반환하는 작은 빌더를 제공합니다. 레지스트리 구조는 직접 정하고, 조회 함수는 각자의 옵션 팩토리에 둡니다.

## `react-query-kit`

쿼리 정의에서 타입이 지정된 훅을 만드는 라이브러리입니다. 키와 옵션 헬퍼, 뮤테이션, 무한 쿼리, 미들웨어를 제공합니다. 훅 작성 방식을 통일하려는 경우에 적합합니다.

`typed-query-keys`는 훅을 생성하지 않고 뮤테이션이나 무한 쿼리 헬퍼도 없습니다. TanStack Query를 직접 호출합니다.

## `typed-query-keys`가 맞는 경우

- **런타임 의존성 0개.** React도 TanStack Query도 가져오지 않습니다.
- **리터럴 튜플 추론.** 호출할 때마다 `as const`를 쓰지 않아도 빌더가 readonly 튜플을 반환합니다.
- **계층 구조.** `nest`는 이름 있는 단계를, `scope`는 인수 기반 접두사를 추가하며 둘 다 루트 옵션을 상속합니다.
- **결정적 정규화.** 배열과 일반 객체를 객체 키 순서를 맞춰 복사합니다. [정확한 규칙](./canonicalization-and-matching.ko.md)을 참고하세요.
- **내장 매칭.** `matchesQueryKey`로 쿼리 클라이언트 없이도 접두사·정확·객체 부분 일치를 판별합니다.
- **독립 `queryOptions`.** TanStack Query v5에서 사용할 수 있는 옵션을 만듭니다. TanStack의 데이터 타입 표시는 추가하지 않으므로 [헬퍼 선택](./tanstack-query.ko.md)을 참고하세요.

## 트레이드오프

- 초기 버전이므로 API가 바뀔 수 있습니다.
- 조회 함수, 훅, 뮤테이션, 페이지네이션은 직접 구성합니다.
- 중첩 배열 등 일부 경우에는 매처의 동작이 TanStack 필터와 다릅니다.
- 정규화는 키를 만들 때마다 재귀 복사를 수행합니다. `Map` 같은 특수 값을 직렬화 가능하게 바꾸지는 않습니다.

[TanStack Query v5 통합](./tanstack-query.ko.md) · [가이드](./guide.ko.md)
