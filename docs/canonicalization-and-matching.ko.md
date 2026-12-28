# 정규화와 매칭

[English](./canonicalization-and-matching.md)

## 정규화

`canonicalizeValue(value)`는 배열과 일반 객체를 재귀적으로 복사합니다. 프로토타입이 null인 객체도 포함합니다. 열거 가능한 자체 문자열 및 심벌 속성을 복사합니다. 문자열 키는 사전순으로 순회하며, 정수 인덱스 키의 열거 순서에는 JavaScript 규칙이 적용됩니다. 열거 가능한 심벌은 기존 순서를 유지합니다. 배열은 순서, 길이, 빈 슬롯을 유지합니다. 한 번의 순회에서 순환 참조와 공유 참조도 보존합니다.

`canonicalizeKey(key)`는 키에 같은 연산을 적용하고 결과를 깊게 동결합니다. 바깥 배열과 복사된 모든 배열 및 일반 객체가 대상입니다. 입력값은 동결하지 않으며, `Date`, `RegExp`, `Map`, `Set`, 클래스 인스턴스처럼 참조를 유지하는 값도 동결하지 않습니다. `key`가 배열이 아니면 `TypeError`를 던집니다. `canonicalizeValue`는 동결 없이 복사만 합니다. 두 함수 모두 입력 타입을 유지합니다.

다른 realm(`node:vm`, iframe)의 일반 객체는 현재 realm의 객체와 똑같이 복사하고 비교합니다. 매칭에서는 다른 realm의 `Date`와 `RegExp`도 값으로 비교합니다. `Symbol.toStringTag` 등으로 흉내만 낸 객체는 실제 `Date`나 `RegExp`와 일치하지 않습니다.

| 값 | 정규화 | 매칭 |
| --- | --- | --- |
| 일반 객체 | 문자열 키를 정렬해 재귀적으로 복사 | 열거 가능한 자체 속성을 재귀적으로 비교 |
| 배열 | 빈 슬롯을 유지하며 재귀적으로 복사 | 내부 배열의 길이와 열거 가능한 자체 속성을 비교 |
| `Date` | 참조 유지 | 타임스탬프를 SameValueZero로 비교(유효하지 않은 날짜끼리는 일치) |
| `RegExp` | 참조 유지 | 소스와 플래그를 비교 |
| `Map`, `Set`, 기타 클래스 인스턴스 | 참조 유지 | 참조 동일성을 비교 |
| `bigint`를 포함한 원시값 | 값 유지 | SameValueZero로 비교(`-0`과 `+0`, `NaN`과 `NaN`은 일치) |

## 접두사, 정확 일치, 부분 일치

`matchesQueryKey(queryKey, prefix, options?)`는 바깥 배열의 요소를 위치별로 비교하며, 두 인수 중 하나라도 배열이 아니면 `false`를 반환합니다. 기본적으로 짧은 접두사가 긴 키에 일치하며, 일반 객체 패턴은 중첩 배열의 내부를 포함한 모든 깊이에서 열거 가능한 속성의 부분집합을 지정할 수 있습니다. 내부 배열은 길이와 열거 가능한 키가 일치해야 합니다. 빈 슬롯과 명시적으로 넣은 `undefined`는 다르게 처리합니다.

`partialObjectMatch: false`는 바깥 키의 접두사 비교를 유지하면서 객체 속성 집합의 일치를 요구합니다. `exact: true`는 `partialObjectMatch` 설정에 관계없이 바깥 배열의 길이와 모든 깊이의 객체 속성 집합이 같아야 합니다. 순환 참조가 있는 배열과 객체도 무한 재귀 없이 비교할 수 있습니다.

```ts
import { canonicalizeKey, matchesQueryKey } from 'typed-query-keys'

const key = canonicalizeKey(['users', { status: 'active', page: 2 }, 'list'])
Object.keys(key[1]) // ['page', 'status']
Object.isFrozen(key) // true

matchesQueryKey(key, ['users', { status: 'active' }]) // true
matchesQueryKey(key, ['users', { status: 'active' }], { partialObjectMatch: false }) // false
matchesQueryKey(key, ['users'], { exact: true }) // false
matchesQueryKey(key, ['users', { page: 2, status: 'active' }, 'list'], { exact: true }) // true
```

## 캐시 키 호환성

정규화는 복사본을 만들고 특수 값은 유지합니다. TanStack Query 기본 해시에는 결과를 고유하게 식별하고 JSON으로 직렬화할 수 있는 값을 사용하세요. bigint ID는 문자열로 변환하고, 날짜는 ISO 문자열로, 순서가 의미 없는 맵은 정렬한 엔트리 배열로 표현할 수 있습니다. 순환 데이터는 TanStack 키에서 제외하세요. TanStack 캐시는 자체 해시와 필터 규칙을 사용합니다. [TanStack Query 키](https://tanstack.com/query/v5/docs/framework/react/guides/query-keys)
