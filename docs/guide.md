# Guide

[한국어](./guide.ko.md)

A query key is an ordered array that identifies cached data. Put the broadest grouping first, followed by the operation and arguments that affect the result. For a multi-tenant application, include the tenant ID wherever it changes the result.

## Build and compose keys

`createQueryKeys(topic, options?)` starts with a single string topic. The default and named imports refer to the same function.

| Member | Behavior |
| --- | --- |
| `all`, `topic` | Two names for the same prefix tuple on the current builder. |
| `one(id)` | Append one part, even when the part itself is an object or an array. |
| `make(parts)` | Append the elements of a single parts array in order. |
| `scope(...parts)` | Append zero or more parts and return a builder for that prefix. |
| `nest(subTopic)` | Append a string subtopic and return a builder. |
| `nest(subTopic, creator)` | Pass the nested builder to a callback and return its result. |

Use `createQueryKeys(topic, creator, options?)` when a feature needs named key factories. Keep each useful invalidation prefix exposed on the registry. Both `scope` and `nest` inherit root options.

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

## ID normalization

The default `normalizeIds: 'preserve'` keeps the value and its type, so `42` and `'42'` remain distinct. Use `'string'` when numbers, bigints, and their string forms should share a key. Conversion applies to every direct number or bigint part added by `one`, `make`, or `scope`, regardless of what it represents. It leaves nested values untouched. The normalized tuple types use `string` for converted parts.

## Immutability

Generated outer tuples are frozen, including builder prefixes. With the default `canonicalize: true`, arrays and plain objects in a generated key are copied recursively and deeply frozen at runtime (leaving caller inputs untouched), while preserved non-plain references (`Date`, `RegExp`, `Map`, `Set`, class instances) remain mutable. With `canonicalize: false`, nested arrays and objects keep their original mutable references.

`mergeQueryKeys({ projects, users })` freezes a shallow copy of the group record. Group values keep their identity, and their names stay as supplied. Creator return values follow the callback's own mutability.

[Canonicalization and matching](./canonicalization-and-matching.md) · [API reference](./api.md)
