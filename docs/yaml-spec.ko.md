# 선언형 YAML 스펙

[English](./yaml-spec.md)

`typed-query-keys`는 런타임 의존성이 없는 YAML 스펙 툴체인을 `typed-query-keys/spec` 하위 경로와 `typed-query-keys` CLI로 제공합니다. 네임스페이스, 스코프, 파라미터 타입, 정규화 기본값을 YAML에 한 번만 정의하면 검증, 런타임 컴파일, 엄격한 타입의 TypeScript 빌더 생성에 그대로 사용할 수 있습니다.

::: tip 별도 YAML 파서가 필요하지 않습니다
`parseQueryKeysYaml`은 런타임 의존성 없이 내장되어 있습니다.
:::

## 빠른 예제

```yaml
# yaml-language-server: $schema=https://blueheartsworkshop.github.io/typed-query-keys/schema/query-keys.schema.json
version: 1
defaults:
  normalizeIds: preserve
  canonicalize: true
namespaces:
  users:
    topic: users
    keys:
      all: {}
      list:
        filters:
          active: boolean?
          page: number?
      detail:
        params:
          id: number
    scopes:
      posts:
        keys:
          list:
            params:
              userId: number
            filters:
              published: boolean?
```

## CLI 워크플로

패키지에 포함된 `typed-query-keys` CLI를 사용합니다.

```sh
# YAML 스펙 파일 검증
npx typed-query-keys validate ./query-keys.yaml

# TypeScript 쿼리 키 빌더를 stdout으로 출력
npx typed-query-keys generate ./query-keys.yaml

# 결과를 파일로 저장 (-o, --output, --output=<path>)
npx typed-query-keys generate ./query-keys.yaml -o ./src/query-keys.generated.ts
```

검증에 실패하면 각 이슈를 stderr에 출력하고 종료 코드 `1`로 종료합니다.

## 프로그래밍 방식 API (`typed-query-keys/spec`)

모든 스펙 헬퍼는 `typed-query-keys/spec` 하위 경로에서 export됩니다.

```ts
import {
  QueryKeysSpecError,
  createQueryKeysFromSpec,
  generateQueryKeysCode,
  parseQueryKeysYaml,
  validateQueryKeysSpec,
} from 'typed-query-keys/spec'
```

### 파싱 및 검증

`parseQueryKeysYaml(yaml: string): QueryKeysSpec`는 YAML 문자열을 파싱하고 `validateQueryKeysSpec`까지 수행합니다. 실패하면 읽기 전용 `issues: readonly SpecValidationIssue[]` 배열(`{ path, code, message }`)을 담은 `QueryKeysSpecError`를 던집니다.

```ts
import { readFileSync } from 'node:fs'
import {
  QueryKeysSpecError,
  parseQueryKeysYaml,
  validateQueryKeysSpec,
} from 'typed-query-keys/spec'

try {
  const raw = readFileSync('./query-keys.yaml', 'utf8')
  const spec = parseQueryKeysYaml(raw)
  // JSON 등에서 이미 파싱된 객체가 있다면 바로 검증할 수 있습니다:
  const verified = validateQueryKeysSpec(spec)
  console.log(Object.keys(verified.namespaces))
} catch (error) {
  if (error instanceof QueryKeysSpecError) {
    for (const issue of error.issues) {
      console.error(`${issue.path}: [${issue.code}] ${issue.message}`)
    }
  }
}
```

### 런타임 컴파일

`createQueryKeysFromSpec(spec: QueryKeysSpec | unknown): Readonly<Record<string, unknown>>`는 `spec`을 검증하고 `createQueryKeys`와 `mergeQueryKeys`를 사용해 네임스페이스, 중첩 스코프, 키 항목을 런타임에 생성합니다.

```ts
import { createQueryKeysFromSpec, parseQueryKeysYaml } from 'typed-query-keys/spec'

const spec = parseQueryKeysYaml(`
version: 1
namespaces:
  users:
    keys:
      detail:
        params:
          id: number
`)

const keys = createQueryKeysFromSpec(spec)
```

정적 TypeScript 타입을 온전히 얻으려면 `generateQueryKeysCode` 또는 CLI `generate` 명령을 사용하세요.

### TypeScript 코드 생성

`generateQueryKeysCode(spec: QueryKeysSpec): string`은 스펙을 검증한 뒤 `queryKeys`를 export하는 TypeScript 모듈 문자열을 반환합니다.

```ts
import { generateQueryKeysCode, parseQueryKeysYaml } from 'typed-query-keys/spec'

const spec = parseQueryKeysYaml(yamlSource)
const tsCode = generateQueryKeysCode(spec)
```

생성된 모듈은 `typed-query-keys`에서 `createQueryKeys`와 `mergeQueryKeys`를 import하며, 파라미터와 선택적 필터 시그니처가 타입 지정된 `queryKeys`를 export합니다.

- `params`와 `filters`가 모두 없는 키는 `.make([...static])` 읽기 전용 튜플을 생성합니다.
- `params`만 있으면 `(params: { ... }) => ...` 함수를 생성합니다.
- `filters`만 있으면 `(filters?: { ... }) => ...` 함수를 생성합니다.
- 둘 다 있으면 `(params: { ... }, filters?: { ... }) => ...` 함수를 생성합니다.

## 스키마 레퍼런스

JSON Schema 파일은 패키지 내 `schema/query-keys.schema.json`에 포함됩니다.

- `$id`: `https://blueheartsworkshop.github.io/typed-query-keys/schema/query-keys.schema.json`
- Draft: JSON Schema `2020-12`
- `additionalProperties: false`

### 최상위 필드

| 필드 | 필수 | 타입 | 설명 |
| --- | --- | --- | --- |
| `namespaces` | 예 | `Record<string, QueryNamespaceSpec>` | 이름 있는 쿼리 키 네임스페이스(키는 `^[A-Za-z_$][A-Za-z0-9_$]*$` 패턴). |
| `version` | 아니요 | `1` | 스펙 형식 버전. |
| `defaults` | 아니요 | `{ normalizeIds?, canonicalize? }` | 모든 네임스페이스가 상속하는 기본 옵션. |

### 기본값 및 네임스페이스 옵션

| 필드 | 타입 | 기본값 | 설명 |
| --- | --- | --- | --- |
| `topic` | `string` (minLength 1) | 네임스페이스/스코프 키 | 사용할 키 세그먼트 이름을 재정의합니다. |
| `normalizeIds` | `'preserve' \| 'string'` | `'preserve'` | ID 정규화 방식을 지정합니다. |
| `canonicalize` | `boolean` | `true` | 결정론적 일반 객체 복사를 활성화합니다. |
| `keys` | `Record<string, QueryKeyEntrySpec>` | — | 이 네임스페이스/스코프에 속한 키 항목. |
| `scopes` | `Record<string, QueryNamespaceSpec>` | — | 중첩 하위 스코프(재귀). |

### 키 항목 (`QueryKeyEntrySpec`)

| 필드 | 타입 | 설명 |
| --- | --- | --- |
| `params` | `Record<string, ParamType>` | 필수 첫 번째 객체 인자 필드. |
| `filters` | `Record<string, ParamType>` | 선택적 필터 객체 인자 필드. |
| `static` | `readonly (string \| number \| boolean)[]` | `params`/`filters` 앞에 붙는 정적 세그먼트. |

### 파라미터 타입 (`ParamType`)

`'string'`, `'number'`, `'boolean'`, `'string?'`, `'number?'`, `'boolean?'`, `'unknown'`

### 보안 및 파서 제한

- 프로토타입 오염을 방지하기 위해 `__proto__`, `constructor`, `prototype` 키는 파서와 검증기 모두에서 거부됩니다.
- 중첩 깊이 제한은 `16`입니다.
- YAML 파서는 탭 들여쓰기를 거부합니다.
- 블록 스칼라, 앵커, 별칭, 태그, 한 줄에 쓴 중첩 목록(`- - a`)은 거부됩니다. `|`, `>`, `&`, `*`, `!`로 시작하는 문자열과 `&`, `*`, `!`로 시작하는 키는 따옴표로 감싸세요.

[가이드](./guide.ko.md) · [TanStack Query v5](./tanstack-query.ko.md) · [API 레퍼런스](./api.ko.md)
