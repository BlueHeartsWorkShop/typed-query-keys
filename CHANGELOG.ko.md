# 변경 이력

[English](./CHANGELOG.md)

이 프로젝트의 주요 변경 사항을 기록합니다. 형식은 [Keep a Changelog](https://keepachangelog.com/ko/1.1.0/)를, 버전 관리는 [유의적 버전](https://semver.org/lang/ko/)을 따릅니다.

## [미출시]

## [0.1.1] - 2026-12-28

### 수정

- 반환된 쿼리 키 내부의 정규화된 일반 객체·배열을 재귀 동결(deep freeze)하고 `QueryKeyBuilder` 객체 자체도 동결해, 중첩 변이가 공유 `scope()` 접두사를 오염시키지 않도록 보강했습니다.
- `matchesQueryKey`의 원시값 및 `Date` 타임스탬프 비교를 SameValueZero로 통일해 `NaN`뿐 아니라 `-0`과 `+0`도 일관되게 일치하도록 수정했습니다.
- 다른 realm(`node:vm`, iframe 등)의 일반 객체·`Date`·`RegExp`를 정상 처리하고, 내장 내부 슬롯 검사를 통해 `Symbol.toStringTag` 위장 및 프로토타입만 상속한 객체를 안전하게 차단합니다.
- `canonicalizeKey`, `builder.make`, `queryOptions`, `matchesQueryKey`에 비배열 입력 런타임 가드를 추가했습니다.
- `NormalizedTuple`에 `readonly`를 부여하고 `queryOptions` 반환 타입을 `Omit<TOptions, 'queryKey'> & { readonly queryKey: TKey }`로 정밀화했으며, DOM·`@types/node`가 없는 순수 ES2022 환경에서도 컴파일되도록 `QueryAbortSignal`을 도입했습니다.

### 변경

- `one()`, `make()`, `scope()` 호출 시 이미 정규화·동결된 기존 접두사를 재복사하지 않도록 최적화했습니다.
- `tsup.config.ts`의 `treeshake: true`를 복원하고 GitHub Actions 워크플로를 `actions/checkout@v5`, `actions/setup-node@v5`로 업그레이드했습니다.

## [0.1.0] - 2026-12-28

### 추가

- 읽기 전용 리터럴 튜플을 추론하는 계층형 키 빌더와 스코프 및 중첩 접두사, 생성 콜백, 레지스트리 그룹화.
- 키에 직접 추가한 number 및 bigint 값을 문자열로 변환하는 옵션.
- 배열과 일반 객체의 정규화 복사, 접두사 및 정확 일치, 객체 속성의 부분 일치 설정.
- 프레임워크에 독립적인 `queryOptions` 헬퍼와 키 타입을 추출하는 `InferQueryKey`.
- TypeScript 선언을 포함하는 ESM 및 CommonJS 진입점과 런타임 의존성 0개.

[미출시]: https://github.com/BlueHeartsWorkShop/typed-query-keys/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/BlueHeartsWorkShop/typed-query-keys/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/BlueHeartsWorkShop/typed-query-keys/releases/tag/v0.1.0
