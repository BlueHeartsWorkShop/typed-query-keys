import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { canonicalizeKey, canonicalizeValue } from '../src'

describe('canonicalizeKey', () => {
  it('sorts plain objects recursively and preserves array order', () => {
    const filters = { z: { y: 1, a: 2 }, a: [{ z: 3, a: 4 }, 0] } as const
    const key = canonicalizeKey(['users', filters])
    expect(Object.keys(key[1])).toEqual(['a', 'z'])
    expect(Object.keys(key[1].z)).toEqual(['a', 'y'])
    expect(Object.keys(key[1].a[0])).toEqual(['a', 'z'])
    expect(key[1].a[1]).toBe(0)
    expect(Object.keys(filters)).toEqual(['z', 'a'])
    expect(Object.isFrozen(key)).toBe(true)
  })

  it('preserves non-plain values and primitive types', () => {
    class Filter {
      z = 1
      a = 2
    }
    const values = [new Date(0), /test/gi, new Map([['z', 1]]), new Set([2]), new Filter(), 3n, NaN] as const
    const result = canonicalizeKey(values)
    for (const [index, value] of values.entries()) {
      expect(result[index]).toBe(value)
    }
  })

  it('preserves circular references and shared values', () => {
    const input: unknown[] = []
    const nested = { z: input, a: 1 }
    input.push(nested, nested, input)
    const result = canonicalizeKey(input)
    expect(result[0]).toBe(result[1])
    expect(result[0]).toHaveProperty('z', result)
    expect(result[2]).toBe(result)
    expect(Object.isFrozen(input)).toBe(false)
  })

  it('sorts, clones, and deeply freezes plain objects from another realm', () => {
    const foreign = runInNewContext('({ z: { y: 1, b: [{ d: 1, c: 2 }] }, a: 1 })') as {
      z: { y: number; b: { d: number; c: number }[] }
      a: number
    }
    expect(Object.getPrototypeOf(foreign)).not.toBe(Object.prototype)

    const result = canonicalizeKey(['users', foreign])
    expect(result[1]).not.toBe(foreign)
    expect(Object.keys(result[1])).toEqual(['a', 'z'])
    expect(Object.keys(result[1].z)).toEqual(['b', 'y'])
    expect(Object.keys(result[1].z.b[0]!)).toEqual(['c', 'd'])
    expect(Object.isFrozen(result[1].z.b[0])).toBe(true)
    expect(Object.isFrozen(foreign)).toBe(false)
  })

  it('does not treat non-plain values from another realm as plain objects', () => {
    const values = runInNewContext(
      '[new Date(0), /a/, new Map(), new Set(), new (class Filter {})()]',
    ) as object[]
    const result = canonicalizeKey(values)
    for (const [index, value] of values.entries()) {
      expect(result[index]).toBe(value)
      expect(Object.isFrozen(value)).toBe(false)
    }
  })

  it('never freezes external instances nested inside a key', () => {
    class Filter {
      data = { page: 1 }
    }
    const values = [new Date(0), new Map(), new Set(), new Filter()] as const
    const result = canonicalizeKey(['users', { values }])
    expect(Object.isFrozen(result[1].values)).toBe(true)
    for (const value of result[1].values) expect(Object.isFrozen(value)).toBe(false)
    expect(Object.isFrozen((result[1].values[3] as Filter).data)).toBe(false)
  })

  it('deeply freezes circular structures without looping', () => {
    const input: Record<string, unknown> = { list: [] }
    input.self = input
    ;(input.list as unknown[]).push(input, input.list)
    const result = canonicalizeKey([input])
    const object = result[0]
    const list = object.list as unknown[]
    expect(object.self).toBe(object)
    expect(list[0]).toBe(object)
    expect(list[1]).toBe(list)
    for (const node of [result, object, list]) expect(Object.isFrozen(node)).toBe(true)
  })

  it.each(['users', 1, null, undefined, { 0: 'users', length: 1 }])(
    'throws a TypeError for the non-array input %o',
    (input) => {
      const call = () => canonicalizeKey(input as unknown as readonly unknown[])
      expect(call).toThrow(TypeError)
      expect(call).toThrow('Expected queryKey to be an array')
    },
  )

  it('preserves null prototypes and treats __proto__ as an own property', () => {
    const input = Object.assign(Object.create(null) as Record<string, unknown>, {
      z: 3,
      ['__proto__']: { b: 2, a: 1 },
    })
    const result = canonicalizeValue(input)
    expect(Object.getPrototypeOf(result)).toBeNull()
    expect(Object.keys(result)).toEqual(['__proto__', 'z'])
    expect(result['__proto__']).toEqual({ a: 1, b: 2 })
  })

  it('handles deeply nested structures without overflowing the call stack', () => {
    let deep: Record<string, unknown> = { leaf: 1 }
    for (let i = 0; i < 8000; i++) {
      deep = { z: i, a: deep }
    }
    const result = canonicalizeKey([deep])
    expect(Object.isFrozen(result)).toBe(true)
    expect(Object.keys(result[0])).toEqual(['a', 'z'])
    expect(Object.isFrozen(result[0])).toBe(true)
  })

  it('does not falsely treat objects with a null-derived custom prototype as plain objects', () => {
    const proto = Object.create(null) as Record<string, unknown>
    proto.helper = () => 'hi'
    const instance = Object.create(proto) as Record<string, unknown>
    instance.z = 1
    instance.a = 2
    const result = canonicalizeKey([instance])
    expect(result[0]).toBe(instance)
    expect(Object.isFrozen(instance)).toBe(false)
  })

  it('canonicalizes foreign-realm plain objects even when they define Symbol.toStringTag', () => {
    const foreign = runInNewContext('({ [Symbol.toStringTag]: "Filter", z: 1, a: 2 })') as Record<
      PropertyKey,
      unknown
    >
    const result = canonicalizeKey([foreign])
    expect(result[0]).not.toBe(foreign)
    expect(Object.keys(result[0])).toEqual(['a', 'z'])
    expect(result[0][Symbol.toStringTag]).toBe('Filter')
    expect(Object.isFrozen(result[0])).toBe(true)
    expect(Object.isFrozen(foreign)).toBe(false)
  })

  it('preserves Array subclasses by reference and sorts extra enumerable properties on plain arrays', () => {
    class MyArray extends Array<number> {
      tag = 'custom'
    }
    const sub = new MyArray(1, 2)
    const nestedResult = canonicalizeKey(['users', sub])
    expect(nestedResult[1]).toBe(sub)
    expect(nestedResult[1]).toBeInstanceOf(MyArray)
    expect(Object.isFrozen(sub)).toBe(false)

    const withExtra = Object.assign([1, 2], { z: 1, a: 2 })
    const sorted = canonicalizeKey([withExtra])[0]
    expect(Object.keys(sorted)).toEqual(['0', '1', 'a', 'z'])
    expect(Object.isFrozen(sorted)).toBe(true)

    // Array.prototype is not a plain object, and top-level non-plain arrays are rejected.
    expect(canonicalizeKey([Array.prototype])[0]).toBe(Array.prototype)
    expect(() => canonicalizeKey(sub)).toThrow(TypeError)
    expect(() => canonicalizeKey(Array.prototype)).toThrow(TypeError)
  })

  it('preserves local and cross-realm Object.prototype by reference without cloning or freezing', () => {
    const foreignProto = runInNewContext('Object.prototype') as object
    const result = canonicalizeKey([Object.prototype, foreignProto])
    expect(result[0]).toBe(Object.prototype)
    expect(result[1]).toBe(foreignProto)
    expect(Object.isFrozen(Object.prototype)).toBe(false)
    expect(Object.isFrozen(foreignProto)).toBe(false)

    // Plain objects from the foreign realm remain canonicalized.
    const foreignPlain = runInNewContext('({ b: 2, a: 1 })') as Record<string, unknown>
    const cloned = canonicalizeKey([foreignPlain])[0]
    expect(cloned).not.toBe(foreignPlain)
    expect(Object.keys(cloned)).toEqual(['a', 'b'])
    expect(Object.isFrozen(cloned)).toBe(true)
  })

  it('treats JSON.parse prototype-pollution keys as sorted own data properties without mutating prototypes', () => {
    const parsed = JSON.parse(
      '{"z":1,"__proto__":{"polluted":true},"constructor":{"b":2,"a":1},"prototype":{"y":2,"x":1}}',
    ) as Record<string, unknown>
    const result = canonicalizeKey([parsed])[0]
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    expect(Object.keys(result)).toEqual(['__proto__', 'constructor', 'prototype', 'z'])
    expect(Object.keys(result.constructor as object)).toEqual(['a', 'b'])
    expect(Object.keys(result.prototype as object)).toEqual(['x', 'y'])
    expect(Object.isFrozen(result)).toBe(true)
  })

  it('preserves enumerable Symbol keys while sorting string keys', () => {
    const symA = Symbol('a')
    const symB = Symbol('b')
    const input: Record<PropertyKey, unknown> = { z: 2, [symA]: { d: 1, c: 2 }, a: 1, [symB]: 'last' }
    const result = canonicalizeKey([input])[0]
    expect(Object.keys(result)).toEqual(['a', 'z'])
    expect(Object.getOwnPropertySymbols(result)).toEqual([symA, symB])
    expect(Object.keys(result[symA] as object)).toEqual(['c', 'd'])
    expect(result[symB]).toBe('last')
    expect(Object.isFrozen(result)).toBe(true)
  })
})
