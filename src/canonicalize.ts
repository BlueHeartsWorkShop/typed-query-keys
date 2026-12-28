export function isPlainObject(value: unknown): value is Record<PropertyKey, unknown> {
  if (value === null || typeof value !== 'object') return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === null ||
    prototype === Object.prototype ||
    // Plain objects from another realm (node:vm, iframes) have a foreign Object.prototype.
    (Object.getPrototypeOf(prototype) === null &&
      Object.prototype.toString.call(value) === '[object Object]')
}

export function enumerableKeys(value: object): (string | symbol)[] {
  return Reflect.ownKeys(value).filter((key) =>
    Object.prototype.propertyIsEnumerable.call(value, key),
  )
}

function cloneValue(value: unknown, seen: WeakMap<object, unknown>): unknown {
  if (Array.isArray(value)) {
    if (seen.has(value)) return seen.get(value)

    const result = new Array<unknown>(value.length)
    seen.set(value, result)
    for (const key of enumerableKeys(value)) {
      defineValue(result, key, cloneValue(Reflect.get(value, key), seen))
    }
    return result
  }

  if (!isPlainObject(value)) return value

  if (seen.has(value)) return seen.get(value)

  const result: object = Object.create(Object.getPrototypeOf(value))
  seen.set(value, result)
  const stringKeys = Object.keys(value).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  const symbolKeys = Object.getOwnPropertySymbols(value).filter((key) =>
    Object.prototype.propertyIsEnumerable.call(value, key),
  )
  for (const key of [...stringKeys, ...symbolKeys]) {
    defineValue(result, key, cloneValue(value[key], seen))
  }
  return result
}

function defineValue(target: object, key: PropertyKey, value: unknown): void {
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    configurable: true,
    writable: true,
  })
}

export function canonicalizeValue<const T>(
  value: T,
  seen?: WeakMap<object, unknown>,
): T {
  return cloneValue(value, seen ?? new WeakMap()) as T
}

// Only call on cloneValue output: every array or plain object reachable there is our own clone,
// so nothing owned by the caller gets frozen.
function deepFreeze(value: unknown, seen: WeakSet<object>): void {
  if (!Array.isArray(value) && !isPlainObject(value)) return
  if (seen.has(value)) return
  seen.add(value)
  for (const key of enumerableKeys(value)) {
    deepFreeze(Reflect.get(value, key), seen)
  }
  Object.freeze(value)
}

export function canonicalizeKey<const T extends readonly unknown[]>(key: T): T {
  if (!Array.isArray(key)) throw new TypeError('Expected queryKey to be an array')
  const result = canonicalizeValue(key)
  deepFreeze(result, new WeakSet())
  return result
}
