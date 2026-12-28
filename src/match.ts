import { enumerableKeys, isPlainObject } from './canonicalize'
import type { MatchQueryKeyOptions, QueryKey } from './types'

type ActivePairs = WeakMap<object, WeakSet<object>>

// Like Object.is, but treats -0 and +0 as equal.
function sameValueZero(left: unknown, right: unknown): boolean {
  return left === right || (Number.isNaN(left) && Number.isNaN(right))
}

const dateTime = Date.prototype.getTime
const regExpSource = Object.getOwnPropertyDescriptor(RegExp.prototype, 'source')!.get!
const regExpFlags = Object.getOwnPropertyDescriptor(RegExp.prototype, 'flags')!.get!

// instanceof or the tag admits a candidate (the tag covers other realms); the built-in
// internal-slot check then rejects objects that merely claim to be a Date or RegExp.
function isDate(value: unknown): value is Date {
  try {
    if (!(value instanceof Date) && Object.prototype.toString.call(value) !== '[object Date]') {
      return false
    }
    dateTime.call(value)
    return true
  } catch {
    return false
  }
}

function isRegExp(value: unknown): value is RegExp {
  try {
    if (!(value instanceof RegExp) && Object.prototype.toString.call(value) !== '[object RegExp]') {
      return false
    }
    regExpSource.call(value)
    return true
  } catch {
    return false
  }
}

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
  if (!Array.isArray(queryKey) || !Array.isArray(prefix)) return false
  if (exact ? queryKey.length !== prefix.length : queryKey.length < prefix.length) return false

  const active: ActivePairs = new WeakMap()

  function match(value: unknown, pattern: unknown): boolean {
    if (sameValueZero(value, pattern)) return true
    if (isDate(value) && isDate(pattern)) {
      return sameValueZero(dateTime.call(value), dateTime.call(pattern))
    }
    if (isRegExp(value) && isRegExp(pattern)) {
      return regExpSource.call(value) === regExpSource.call(pattern) &&
        regExpFlags.call(value) === regExpFlags.call(pattern)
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
