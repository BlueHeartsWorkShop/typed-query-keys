# Canonicalization and matching

[한국어](./canonicalization-and-matching.ko.md)

## Canonicalization

`canonicalizeValue(value)` recursively copies arrays and plain objects, including objects with a null prototype. It copies own enumerable string and symbol properties. String keys are visited in lexicographic order, subject to JavaScript's numeric index enumeration rules. Enumerable symbols retain their original order. Arrays preserve order, length, and holes. The copy preserves circular references and shared references within the same traversal.

`canonicalizeKey(key)` runs the same operation on a key and deep-freezes the result: the outer array and every copied array and plain object. Your input is left unfrozen, and preserved references such as `Date`, `RegExp`, `Map`, `Set`, and class instances are not frozen. It throws a `TypeError` when `key` is not an array. `canonicalizeValue` copies without freezing. Both helpers preserve the input type.

Plain objects from another realm (`node:vm`, iframes) are copied and compared like local ones. Matching also compares `Date` and `RegExp` values from another realm by value. An object that only imitates one of them, for example through `Symbol.toStringTag`, does not match a real `Date` or `RegExp`.

| Value | Canonicalization | Matching |
| --- | --- | --- |
| Plain object | Copy recursively with ordered string keys | Compare own enumerable properties recursively |
| Array | Copy recursively with holes preserved | Compare nested arrays by length and own enumerable properties |
| `Date` | Preserve reference | Compare timestamps with SameValueZero (two invalid dates match) |
| `RegExp` | Preserve reference | Compare source and flags |
| `Map`, `Set`, other class instances | Preserve reference | Compare identity |
| Primitives, including `bigint` | Preserve value | Compare with SameValueZero (`-0` equals `+0`, `NaN` equals `NaN`) |

## Prefix, exact, and partial matching

`matchesQueryKey(queryKey, prefix, options?)` compares the outer array position by position, and returns `false` if either argument is not an array. By default a shorter prefix matches a longer key, and plain object patterns can specify a subset of enumerable properties at any nesting depth, including within arrays. Nested arrays themselves require the same length and matching enumerable keys. A hole differs from an explicit `undefined`.

Set `partialObjectMatch: false` to require matching object property sets while retaining prefix matching for the outer key. Set `exact: true` to require equal outer lengths and matching object property sets throughout, regardless of `partialObjectMatch`. Circular arrays and objects can be compared without infinite recursion.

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

## Cache key compatibility

Canonicalization produces a copy and leaves special values in place. For TanStack Query's default hash, use JSON-serializable data that uniquely identifies the result. Convert bigint IDs to strings and represent special objects explicitly, for example by using a date's ISO string or a sorted array of map entries when order is irrelevant. Omit cyclic data from TanStack keys. TanStack's cache uses its own hash and filter semantics. [TanStack Query keys](https://tanstack.com/query/v5/docs/framework/react/guides/query-keys)
