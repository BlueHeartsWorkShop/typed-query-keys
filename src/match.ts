import { enumerableKeys, isPlainObject } from './canonicalize'
import type { MatchQueryKeyOptions, QueryKey } from './types'

type ActivePairs = WeakMap<object, WeakSet<object>>

function compareContainers(
  value: object,
  pattern: object,
  partial: boolean,
  match: (left: unknown, right: unknown) => boolean,
): boolean {
  const patternKeys = enumerableKeys(pattern)
  if (!partial && enumerableKeys(value).length !== patternKeys.length) return false
  return patternKeys.every((key) =>
    Object.prototype.propertyIsEnumerable.call(value, key) &&
    match(Reflect.get(value, key), Reflect.get(pattern, key)),
  )
}

export function matchesQueryKey(
  queryKey: QueryKey,
  prefix: QueryKey,
  { exact = false, partialObjectMatch = true }: MatchQueryKeyOptions = {},
): boolean {
  if (exact ? queryKey.length !== prefix.length : queryKey.length < prefix.length) return false

  const active: ActivePairs = new WeakMap()

  function match(value: unknown, pattern: unknown): boolean {
    if (Object.is(value, pattern)) return true
    if (value instanceof Date && pattern instanceof Date) {
      return Object.is(value.getTime(), pattern.getTime())
    }
    if (value instanceof RegExp && pattern instanceof RegExp) {
      return value.source === pattern.source && value.flags === pattern.flags
    }

    const bothArrays = Array.isArray(value) && Array.isArray(pattern)
    if (bothArrays && value.length !== pattern.length) return false
    if (!bothArrays && !(isPlainObject(value) && isPlainObject(pattern))) return false

    let patterns = active.get(value)
    if (patterns?.has(pattern)) return true
    if (!patterns) {
      patterns = new WeakSet()
      active.set(value, patterns)
    }

    patterns.add(pattern)
    try {
      return compareContainers(value, pattern, !bothArrays && !exact && partialObjectMatch, match)
    } finally {
      patterns.delete(pattern)
    }
  }

  for (let index = 0; index < prefix.length; index++) {
    if (Object.hasOwn(queryKey, index) !== Object.hasOwn(prefix, index)) return false
    if (!match(queryKey[index], prefix[index])) return false
  }
  return true
}
