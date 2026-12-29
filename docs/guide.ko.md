# 가이드

[English](./guide.md)

쿼리 키는 캐시 데이터를 식별하는 순서 있는 배열입니다. 가장 넓은 범위부터 시작해 결과를 결정하는 작업 이름과 인수를 뒤에 붙입니다. 멀티테넌트 애플리케이션에서는 테넌트에 따라 결과가 달라지는 모든 키에 테넌트 ID를 포함하세요.

## 키 생성과 조합

`createQueryKeys(topic, options?)`는 문자열 토픽 하나로 시작합니다. 기본 내보내기와 이름 있는 내보내기는 같은 함수입니다.

| 멤버 | 동작 |
| --- | --- |
| `all`, `topic` | 현재 빌더의 동일한 접두사 튜플을 가리킵니다. |
| `one(id)` | 객체나 배열도 하나의 요소로 추가합니다. |
| `make(parts)` | 배열 하나를 받아 내부 요소를 순서대로 추가합니다. |
| `scope(...parts)` | 요소를 0개 이상 추가하고 해당 접두사의 빌더를 반환합니다. |
| `nest(subTopic)` | 문자열 하위 토픽을 붙인 빌더를 반환합니다. |
| `nest(subTopic, creator)` | 중첩 빌더를 콜백에 전달하고 콜백의 결과를 반환합니다. |

기능별로 이름 있는 키 팩토리가 필요하면 `createQueryKeys(topic, creator, options?)`를 사용하세요. 무효화에 쓸 접두사는 레지스트리에 노출합니다. `scope`와 `nest`는 모두 루트 옵션을 상속합니다.

```ts
import { createQueryKeys, mergeQueryKeys } from 'typed-query-keys'

const projects = createQueryKeys('projects', (root) => ({
  all: root.all,
  tasks: (projectId: number) =>
    root.scope(projectId).nest('tasks', (tasks) => ({
      all: tasks.all,
      detail: (taskId: number) => tasks.one(taskId),
      list: (done: boolean) => tasks.make(['list', { done }]),
    })),
}), { normalizeIds: 'string' })

const keys = mergeQueryKeys({ projects, users: createQueryKeys('users') })
keys.projects.tasks(7).all          // ['projects', '7', 'tasks']
keys.projects.tasks(7).detail(42)   // ['projects', '7', 'tasks', '42']
keys.projects.tasks(7).list(false)  // ['projects', '7', 'tasks', 'list', { done: false }]
```

## YAML 선언적 스펙

`./spec` 패키지에서 다음 유틸리티를 가져옵니다:

```ts
import {
  parseQueryKeysYaml,
  validateQueryKeysSpec,
  createQueryKeysFromSpec,
  generateQueryKeysCode,
} from 'typed-query-keys/spec'
```

### `parseQueryKeysYaml(yaml: string): QueryKeysSpec`

YAML 문자열을 `QueryKeysSpec` 객체로 파싱하며, 내부에서 검증자를 실행합니다. 프로토타입 오염 보호와 깊이 제한(최대 16레벨)이 있는 제로 의존성 YAML 부분 파서입니다.

### `validateQueryKeysSpec(input: unknown): QueryKeysSpec`

`QueryKeysSpec` 객체를 엄격히 검증합니다. 프로토타입 오염 키(`__proto__`, `constructor`, `prototype`), 알 수 없는 키, Invalid `normalizeIds` 값, Invalid `canonicalize` boolean 값, Invalid 토픽 문자열, Invalid 네임스페이스 이름, Invalid 파람 유형, 중복 키 및 네임스페이스 이름을 확인합니다.

### `createQueryKeysFromSpec(spec: QueryKeysSpec | unknown): Readonly<Record<string, unknown>>`

스펙을 검증하고 쿼리 키 객체로 컴파일합니다. 반환된 객체는 네임스페이스 이름을 키로 하며, 스펙의 네임스페이스, 키, 스코프로부터 빌드된 병합된 쿼리 키 그룹을 값으로 가집니다.

### `generateQueryKeysCode(spec: QueryKeysSpec): string`

검증된 스펙으로부터 리터럴 보존 TypeScript 코드를 생성합니다. Generated code exports query key factories and merge functions, preserving the exact literal tuple types from the spec.

### JSON Schema

`schema/query-keys.schema.json`에 있는 JSON Schema Draft 2020-12 정의는 편집기 자동완인과 스펙 형식 검증을 제공합니다. `version`, `defaults`, 및 `namespaces`를 coverage하며, `keys`와 `scopes`의 중첩도 지원하고 프로토타입 오염 키를 금지합니다.

### CLI

`typed-query-keys` CLI는 두 가지 서브커맨드를 제공합니다:

- `typed-query-keys validate <yaml-file>` - YAML 스펙 파일 검증
- `typed-query-keys generate <yaml-file> <output-dir>` - YAML 스펙으로부터 TypeScript 코드 생성

## 키 생성과 조합

`createQueryKeys(topic, options?)`는 문자열 토픽 하나로 시작합니다. 기본 내보내기와 이름 있는 내보내기는 같은 함수입니다.

| 멤버 | 동작 |
| --- | --- |
| `all`, `topic` | 현재 빌더의 동일한 접두사 튜플을 가리킵니다. |
| `one(id)` | 객체나 배열도 하나의 요소로 추가합니다. |
| `make(parts)` | 배열 하나를 받아 내부 요소를 순서대로 추가합니다. |
| `scope(...parts)` | 요소를 0개 이상 추가하고 해당 접두사의 빌더를 반환합니다. |
| `nest(subTopic)` | 문자열 하위 토픽을 붙인 빌더를 반환합니다. |
| `nest(subTopic, creator)` | 중첩 빌더를 콜백에 전달하고 콜백의 결과를 반환합니다. |

기능별로 이름 있는 키 팩토리가 필요하면 `createQueryKeys(topic, creator, options?)`를 사용하세요. 무효화에 쓸 접두사는 레지스트리에 노출합니다. `scope`와 `nest`는 모두 루트 옵션을 상속합니다.

```ts
import { createQueryKeys, mergeQueryKeys } from 'typed-query-keys'

const projects = createQueryKeys('projects', (root) => ({
  all: root.all,
  tasks: (projectId: number) =>
    root.scope(projectId).nest('tasks', (tasks) => ({
      all: tasks.all,
      detail: (taskId: number) => tasks.one(taskId),
      list: (done: boolean) => tasks.make(['list', { done }]),
    })),
}), { normalizeIds: 'string' })

const keys = mergeQueryKeys({ projects, users: createQueryKeys('users') })
keys.projects.tasks(7).all          // ['projects', '7', 'tasks']
keys.projects.tasks(7).detail(42)   // ['projects', '7', 'tasks', '42']
keys.projects.tasks(7).list(false)  // ['projects', '7', 'tasks', 'list', { done: false }]
```

## ID 정규화

기본값 `normalizeIds: 'preserve'`는 값과 타입을 유지하므로 `42`와 `'42'`가 서로 다른 키에 들어갑니다. 숫자, bigint, 해당 문자열이 같은 키를 사용해야 한다면 `'string'`을 선택하세요. `one`, `make`, `scope`로 직접 추가하는 모든 number와 bigint 요소를 용도와 관계없이 변환합니다. 내부 객체나 배열에 든 값은 그대로 유지합니다. 변환된 요소의 튜플 타입은 `string`입니다.

## 불변성

빌더의 접두사를 포함해 생성한 키의 바깥 튜플은 동결됩니다. 기본값 `canonicalize: true`는 새 키의 배열과 일반 객체를 재귀적으로 복사하고 런타임에서 깊게 동결합니다(호출자 입력은 변경하지 않음). 다만 `Date`, `RegExp`, `Map`, `Set`, 클래스 인스턴스처럼 원본 참조를 유지하는 비일반 객체는 변경 가능한 상태로 남습니다. `canonicalize: false`를 설정하면 내부 배열과 일반 객체도 원래의 변경 가능한 참조를 유지합니다.

`mergeQueryKeys({ projects, users })`는 그룹 레코드를 얕게 복사해 동결합니다. 그룹 값은 기존 참조를, 각 그룹 이름은 전달한 이름을 유지합니다. 생성 콜백의 반환값은 콜백에서 정한 변경 가능성을 따릅니다.

[정규화와 매칭](./canonicalization-and-matching.ko.md) · [API 레퍼런스](./api.ko.md)
