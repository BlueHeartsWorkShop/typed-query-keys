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
})
