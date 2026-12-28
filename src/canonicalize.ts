const objectCtorString = Function.prototype.toString.call(Object)
const arrayCtorString = Function.prototype.toString.call(Array)

function isObjectPrototype(value: object): boolean {
  if (value === Object.prototype) return true
  const ctorDesc = Object.getOwnPropertyDescriptor(value, 'constructor')
  if (!ctorDesc || !('value' in ctorDesc) || typeof ctorDesc.value !== 'function') return false
  return (
    ctorDesc.value.prototype === value &&
    Function.prototype.toString.call(ctorDesc.value) === objectCtorString
  )
}

export function isPlainObject(value: unknown): value is Record<PropertyKey, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  if (prototype === null) return !isObjectPrototype(value)
  if (prototype === Object.prototype) return true
  if (Object.getPrototypeOf(prototype) !== null) return false
  // Plain objects from another realm (node:vm, iframes) inherit from that realm's Object.prototype.
  return isObjectPrototype(prototype)
}

export function isPlainArray(value: unknown): value is unknown[] {
  if (!Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  if (prototype === Array.prototype) return true
  if (prototype === null) return false
  const parent = Object.getPrototypeOf(prototype)
  if (parent === null || Object.getPrototypeOf(parent) !== null) return false
  const ctorDesc = Object.getOwnPropertyDescriptor(prototype, 'constructor')
  if (!ctorDesc || !('value' in ctorDesc) || typeof ctorDesc.value !== 'function') return false
  return (
    ctorDesc.value.prototype === prototype &&
    Function.prototype.toString.call(ctorDesc.value) === arrayCtorString
  )
}

export function enumerableKeys(value: object): (string | symbol)[] {
  return Reflect.ownKeys(value).filter((key) =>
    Object.prototype.propertyIsEnumerable.call(value, key),
  )
}

function sortedEnumerableKeys(value: object): (string | symbol)[] {
  const stringKeys = Object.keys(value).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  const symbolKeys = Object.getOwnPropertySymbols(value).filter((key) =>
    Object.prototype.propertyIsEnumerable.call(value, key),
  )
  return [...stringKeys, ...symbolKeys]
}

function defineValue(target: object, key: PropertyKey, value: unknown): void {
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    configurable: true,
    writable: true,
  })
}

function createContainerShell(value: unknown): object | undefined {
  if (isPlainArray(value)) return new Array<unknown>(value.length)
  if (isPlainObject(value)) return Object.create(Object.getPrototypeOf(value)) as object
  return undefined
}

function cloneValue(
  root: unknown,
  seen: WeakMap<object, unknown>,
): unknown {
  if (root === null || typeof root !== 'object') return root
  if (seen.has(root)) return seen.get(root)

  const rootShell = createContainerShell(root)
  if (!rootShell) return root

  seen.set(root, rootShell)
  const stack: Array<[object, object]> = [[root, rootShell]]

  while (stack.length > 0) {
    const [source, target] = stack.pop()!
    for (const key of sortedEnumerableKeys(source)) {
      const child = Reflect.get(source, key)
      if (child !== null && typeof child === 'object') {
        if (seen.has(child)) {
          defineValue(target, key, seen.get(child))
          continue
        }
        const childShell = createContainerShell(child)
        if (childShell) {
          seen.set(child, childShell)
          stack.push([child, childShell])
          defineValue(target, key, childShell)
          continue
        }
      }
      defineValue(target, key, child)
    }
  }

  return rootShell
}

export function canonicalizeValue<const T>(
  value: T,
  seen?: WeakMap<object, unknown>,
): T {
  return cloneValue(value, seen ?? new WeakMap()) as T
}

// Only call on cloneValue output: every plain array or plain object reachable there is our own
// clone, so nothing owned by the caller gets frozen.
function deepFreeze(root: unknown, seen: WeakSet<object>): void {
  const stack: unknown[] = [root]
  while (stack.length > 0) {
    const current = stack.pop()
    if (!isPlainArray(current) && !isPlainObject(current)) continue
    if (seen.has(current)) continue
    seen.add(current)
    for (const key of enumerableKeys(current)) {
      stack.push(Reflect.get(current, key))
    }
    Object.freeze(current)
  }
}

export function canonicalizeKey<const T extends readonly unknown[]>(key: T): T {
  if (!isPlainArray(key)) throw new TypeError('Expected queryKey to be an array')
  const result = cloneValue(key, new WeakMap()) as T
  deepFreeze(result, new WeakSet())
  return result
}
