export function isPlainObject(value: unknown): value is Record<PropertyKey, unknown> {
  if (value === null || typeof value !== 'object') return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === null || prototype === Object.prototype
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
  const stringKeys = Object.keys(value).sort()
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

export function canonicalizeKey<const T extends readonly unknown[]>(key: T): T {
  return Object.freeze(canonicalizeValue(key))
}
