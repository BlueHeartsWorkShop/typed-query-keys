# 변경 이력

[English](https://github.com/BlueHeartsWorkShop/typed-query-keys/blob/main/CHANGELOG.md)

이 프로젝트의 주요 변경 사항을 기록합니다. 형식은 [Keep a Changelog](https://keepachangelog.com/ko/1.1.0/)를, 버전 관리는 [유의적 버전](https://semver.org/lang/ko/)을 따릅니다.

## [미출시]

### 변경 (호환성 깨짐)

- YAML 파서: `|`, `>`, `&`, `*`, `!`로 시작하는 따옴표 없는 값은 이제 문자열이 아니라 오류입니다(예: `>=`, `!important`). 따옴표로 감싸세요
- YAML 파서: `&`, `*`, `!`로 시작하는 따옴표 없는 키와 한 줄에 쓴 중첩 목록(`- - a`)은 이제 오류입니다. 텍스트로 쓰려면 따옴표로 감싸세요
- YAML 파서: 따옴표 없는 텍스트 안의 따옴표 뒤 ` #`는 이제 주석입니다. `say "hi # there"`는 `say "hi`로 읽히므로 전체를 따옴표로 감싸세요
- YAML 파서: 따옴표 없는 텍스트 중간의 따옴표는 더 이상 뒤의 문자를 보호하지 않습니다. `- Use one of, "type: topic"` 같은 목록 항목은 이제 매핑으로 읽히고, `{ }`·`[ ]` 안에서는 그런 따옴표 뒤의 쉼표, 괄호, ` #`가 값을 나누거나 오류를 냅니다(`[say "a, b"]`는 항목 두 개). 전체를 따옴표로 감싸세요
- YAML 파서: `- -`는 중첩 목록이라 이제 오류입니다. 텍스트는 `- "-"`로 쓰세요

### 수정

- YAML 파서: 전에는 오류였던 맨 앞의 `---`와 끝의 `...`를 허용합니다. `...` 뒤나 두 번째 `---` 뒤의 내용은 지원하지 않는다고 알려 줍니다
- YAML 파서: 쉼표나 괄호가 든 따옴표 없는 값(`a, b`)을 `[ ]`, `{ }` 밖에서는 오류 대신 하나의 문자열로 읽습니다
- YAML 파서: 일반 값 안의 따옴표(`Bob's room # note`) 때문에 뒤의 주석이 값에 포함되던 문제 수정
- YAML 파서: 블록 스칼라, 앵커, 별칭, 태그를 일반 문자열로 읽지 않고 오류 처리
- YAML 파서: 키와 같은 들여쓰기의 목록 허용
- 문서 사이트에서 JSON Schema를 제공하고, CLI 사용법 문서를 실제 CLI와 일치시킴

## [0.2.0] - 2026-12-29

### 추가

- YAML-first 선언적 스펙 (`src/spec/`)로 계층형 쿼리 키를 코드 우선 YAML로 정의
- 프로토타입 오염 보호와 깊이 제한이 있는 제로 의존성 YAML 부분 파서 (`parseQueryKeysYaml`)
- 프로토타입 오염 및 깊이 가드가 있는 엄격한 검증자 (`validateQueryKeysSpec`)
- 검증된 스펙을 쿼리 키 객체로 컴파일하는 런타임 빌더 (`createQueryKeysFromSpec`)
- 스펙으로부터 타입이 붙은 키 팩토리를 생성하는 리터럴 보존 TypeScript 코드젠 (`generateQueryKeysCode`)
- YAML 스펙 검증 및 TypeScript 코드 생성을 위한 CLI (`typed-query-keys validate|generate`)
- 편집기 검증 및 타입 안정성을 위한 JSON Schema Draft 2020-12 (`schema/query-keys.schema.json`)
- `./spec` 패키지 내보내기: `parseQueryKeysYaml`, `validateQueryKeysSpec`, `createQueryKeysFromSpec`, `generateQueryKeysCode`

### 변경

- CHANGELOG 하단 비교 링크 업데이트

## [0.1.4] - 2026-12-28

### 수정

- `isPlainObject`에서 로컬 및 크로스 렐름 `Object.prototype`을 제외해 `canonicalizeKey`가 복제·동결 없이 참조를 보존하고, `matchesQueryKey`가 `{}`와 오탐 일치하지 않도록 수정했습니다.
- `docs/api.md`·`docs/api.ko.md`를 `src/index.ts`의 실제 공개 시그니처(`createQueryKeys` 4개 오버로드, 조건부 `QueryKeyOptions`, `exactOptionalPropertyTypes` 호환 `MatchQueryKeyOptions`)와 동기화했습니다.
- 누락되었던 `[0.1.3]` compare 참조 링크를 추가하고 `[Unreleased]`/`[미출시]` 기준 태그를 `v0.1.4...HEAD`로 정합화했습니다.

### 테스트

- 로컬·크로스 렐름 `Object.prototype`, `JSON.parse` 기반 프로토타입 오염 키(`__proto__`, `constructor`, `prototype`), 열거 가능 `Symbol` 키, `matchesQueryKey` 최상위 순환 배열 회귀 테스트를 추가했습니다.

## [0.1.3] - 2026-12-28

### 수정

- 영문·한국어 문서(`docs/api`, `docs/tanstack-query`, `docs/guide`, `docs/releasing`)를 실제 런타임 및 타입 동작과 일치하도록 동기화했습니다: 필수 `QueryFnContext.signal`, 최신 `queryOptions` 오버로드(이전 `KeyedOptions` 제거), `canonicalize: true` 시 깊은 동결 불변성, 프리릴리스 자동 `--tag next` 게시.
- npmjs.com 렌더링을 위해 `CHANGELOG.ko.md`의 언어 전환 링크를 절대 GitHub URL로 변경했습니다.

## [0.1.2] - 2026-12-28

### 추가

- 수동 `as const` + TanStack Query v5 `queryOptions`, `@lukemorales/query-key-factory`, `react-query-kit`, `tRPC`/`ts-rest`/코드젠, `SWR`과 비교한 영문·한국어 비교 문서(`docs/comparison.md`, `docs/comparison.ko.md`) 및 README 비교 요약(기능표, 동일 도메인 코드 비교, TanStack 코어 동작 차이, 마이그레이션 가이드, 비적합 기준)을 추가했습니다.
- CI에 Node 20/22 매트릭스와 ESM/CJS 패키지 export 스모크 테스트를 추가했습니다.

### 수정

- 희소 배열의 홀(hole)을 `O(ownKeys)`로 보존하고, 재귀 대신 반복 스택(깊이 100k+ 안전)을 사용하며, `matchesQueryKey`에 공귀납(coinductive) 쌍 방문 검사를 도입해 순환 참조 및 다이아몬드 DAG를 선형 시간으로 처리합니다.
- cross-realm `isPlainObject`/`isPlainArray` 검사를 강화하고, `canonicalizeKey`·`matchesQueryKey`·`queryOptions` 전반에서 `Array.prototype` 및 최상위 `Array` 서브클래스를 일관되게 거부하며, `RegExp` 플래그를 내부 슬롯 getter로 비교합니다.
- `queryOptions`에서 `canonicalize: true`일 때 `options.queryKey` getter가 1회만 호출되도록 수정했습니다.
- `exactOptionalPropertyTypes: true`와 `false` 양쪽에서 TypeScript 타입 건전성을 강화했습니다:
  - `queryOptions`에서 `unique symbol`(`skipToken`), `| undefined`, 선택적 `queryFn?`을 정확히 보존하며, `queryFn` 미지정 시 불필요한 `queryFn` 속성을 추가하지 않습니다.
  - `InlineQueryFn`의 메서드 문법 이변성(bivariance)을 제거하고, 필수·선택 `signal` 속성을 `QueryAbortSignal` 기준으로 검증하며, 가변 `queryKey` 콜백을 차단하고, 사전 타입 가변 튜플을 `readonly` 출력으로 변환하며, 호환 가능한 재사용 fetcher 유니온을 지원합니다.
  - `createQueryKeys`에서 `normalizeIds` 또는 전체 `options` 인자가 `undefined`일 수 있는 경우에도 `'preserve' | 'string'` 추론이 손실되지 않도록 수정했습니다.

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

[미출시]: https://github.com/BlueHeartsWorkShop/typed-query-keys/compare/v0.1.4...HEAD
[0.2.0]: https://github.com/BlueHeartsWorkShop/typed-query-keys/compare/v0.1.4...v0.2.0
[0.1.4]: https://github.com/BlueHeartsWorkShop/typed-query-keys/compare/v0.1.3...v0.1.4
[0.1.3]: https://github.com/BlueHeartsWorkShop/typed-query-keys/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/BlueHeartsWorkShop/typed-query-keys/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/BlueHeartsWorkShop/typed-query-keys/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/BlueHeartsWorkShop/typed-query-keys/releases/tag/v0.1.0
