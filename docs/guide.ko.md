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

## ID 정규화

기본값 `normalizeIds: 'preserve'`는 값과 타입을 유지하므로 `42`와 `'42'`가 서로 다른 키에 들어갑니다. 숫자, bigint, 해당 문자열이 같은 키를 사용해야 한다면 `'string'`을 선택하세요. `one`, `make`, `scope`로 직접 추가하는 모든 number와 bigint 요소를 용도와 관계없이 변환합니다. 내부 객체나 배열에 든 값은 그대로 유지합니다. 변환된 요소의 튜플 타입은 `string`입니다.

## 불변성

빌더의 접두사를 포함해 생성한 키의 바깥 튜플은 동결됩니다. 기본값 `canonicalize: true`는 새 키의 배열과 일반 객체를 재귀적으로 복사하고 런타임에서 깊게 동결합니다(호출자 입력은 변경하지 않음). 다만 `Date`, `RegExp`, `Map`, `Set`, 클래스 인스턴스처럼 원본 참조를 유지하는 비일반 객체는 변경 가능한 상태로 남습니다. `canonicalize: false`를 설정하면 내부 배열과 일반 객체도 원래의 변경 가능한 참조를 유지합니다.

`mergeQueryKeys({ projects, users })`는 그룹 레코드를 얕게 복사해 동결합니다. 그룹 값은 기존 참조를, 각 그룹 이름은 전달한 이름을 유지합니다. 생성 콜백의 반환값은 콜백에서 정한 변경 가능성을 따릅니다.

[정규화와 매칭](./canonicalization-and-matching.ko.md) · [API 레퍼런스](./api.ko.md)
