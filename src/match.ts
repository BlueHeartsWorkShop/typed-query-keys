import { enumerableKeys, isPlainArray, isPlainObject } from './canonicalize'
import type { MatchQueryKeyOptions, QueryKey } from './types'

// Like Object.is, but treats -0 and +0 as equal.
function sameValueZero(left: unknown, right: unknown): boolean {
  return left === right || (Number.isNaN(left) && Number.isNaN(right))
}

const dateTime = Date.prototype.getTime
const regExpSource = Object.getOwnPropertyDescriptor(RegExp.prototype, 'source')!.get!
const regExpFlagGetters = [
  'hasIndices',
  'global',
  'ignoreCase',
  'multiline',
  'dotAll',
  'unicode',
  'unicodeSets',
  'sticky',
]
  .map((name) => Object.getOwnPropertyDescriptor(RegExp.prototype, name)?.get)
  .filter((getter): getter is (this: RegExp) => boolean => typeof getter === 'function')

// Internal-slot brand checks work across realms and ignore Symbol.toStringTag spoofing.
function isDate(value: unknown): value is Date {
  if (value === null || typeof value !== 'object') return false
  try {
    dateTime.call(value)
    return true
  } catch {
    return false
  }
}

function isRegExp(value: unknown): value is RegExp {
  if (value === null || typeof value !== 'object' || !Object.hasOwn(value, 'lastIndex')) {
    return false
  }
  try {
    regExpSource.call(value)
    return true
  } catch {
    return false
  }
}

function sameRegExpFlags(left: RegExp, right: RegExp): boolean {
  for (const getter of regExpFlagGetters) {
    if (getter.call(left) !== getter.call(right)) return false
  }
  return true
}

function isArrayIndex(key: PropertyKey, length: number): number {
  if (typeof key !== 'string') return -1
  const index = Number(key)
  return Number.isInteger(index) && index >= 0 && index < length && String(index) === key
    ? index
    : -1
}

export function matchesQueryKey(
  queryKey: QueryKey,
  prefix: QueryKey,
  { exact = false, partialObjectMatch = true }: MatchQueryKeyOptions = {},
): boolean {
  if (!isPlainArray(queryKey) || !isPlainArray(prefix)) return false
  const prefixLength = prefix.length
  if (exact ? queryKey.length !== prefixLength : queryKey.length < prefixLength) return false

  const stack: Array<[unknown, unknown]> = []

  // Iterate own enumerable keys only so huge sparse arrays match in O(own keys).
  let prefixIndexCount = 0
  for (const key of enumerableKeys(prefix)) {
    const index = isArrayIndex(key, prefixLength)
    if (index >= 0) prefixIndexCount++
    if (!Object.prototype.propertyIsEnumerable.call(queryKey, key)) return false
    stack.push([Reflect.get(queryKey, key), Reflect.get(prefix, key)])
  }

  let queryKeyPrefixIndexCount = 0
  for (const key of enumerableKeys(queryKey)) {
    const index = isArrayIndex(key, queryKey.length)
    if (index >= 0) {
      if (index < prefixLength) queryKeyPrefixIndexCount++
    } else if (!Object.prototype.propertyIsEnumerable.call(prefix, key)) {
      return false
    }
  }
  if (queryKeyPrefixIndexCount !== prefixIndexCount) return false

  // Coinductive pair-visitation handles cycles and prevents exponential blowup on diamond DAGs.
  const visited = new WeakMap<object, WeakSet<object>>()

  while (stack.length > 0) {
    const [value, pattern] = stack.pop()!
    if (sameValueZero(value, pattern)) continue

    if (isDate(value) && isDate(pattern)) {
      if (!sameValueZero(dateTime.call(value), dateTime.call(pattern))) return false
      continue
    }
    if (isRegExp(value) && isRegExp(pattern)) {
      if (
        regExpSource.call(value) !== regExpSource.call(pattern) ||
        !sameRegExpFlags(value, pattern)
      ) {
        return false
      }
      continue
    }

    const bothArrays = isPlainArray(value) && isPlainArray(pattern)
    if (bothArrays && value.length !== pattern.length) return false
    if (!bothArrays && !(isPlainObject(value) && isPlainObject(pattern))) return false

    const objValue = value as object
    const objPattern = pattern as object
    let seenPatterns = visited.get(objValue)
    if (seenPatterns?.has(objPattern)) continue
    if (!seenPatterns) {
      seenPatterns = new WeakSet()
      visited.set(objValue, seenPatterns)
    }
    seenPatterns.add(objPattern)

    const partial = !bothArrays && !exact && partialObjectMatch
    const patternKeys = enumerableKeys(objPattern)
    if (!partial && enumerableKeys(objValue).length !== patternKeys.length) return false
    for (const key of patternKeys) {
      if (!Object.prototype.propertyIsEnumerable.call(objValue, key)) return false
      stack.push([Reflect.get(objValue, key), Reflect.get(objPattern, key)])
    }
  }

  return true
}
