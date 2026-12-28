import { describe, expect, it } from 'vitest'
import { queryOptions } from '../src'

describe('queryOptions', () => {
  it('canonicalizes only the query key and preserves extra fields', () => {
    const options = {
      queryKey: ['users', { z: 1, a: 2 }] as const,
      queryFn: () => ['Ada'],
      staleTime: 100,
      enabled: true,
      select: (names: string[]) => names.length,
    }
    const result = queryOptions(options)
    expect(result).not.toBe(options)
    expect(result.queryKey).not.toBe(options.queryKey)
    expect(Object.keys(result.queryKey[1])).toEqual(['a', 'z'])
    expect(Object.keys(options.queryKey[1])).toEqual(['z', 'a'])
    expect(Object.isFrozen(result.queryKey)).toBe(true)
    expect(result.queryFn).toBe(options.queryFn)
    expect(result.select).toBe(options.select)
    expect(result.staleTime).toBe(100)
    expect(result.enabled).toBe(true)
  })

  it('deeply freezes the canonical queryKey without freezing the input', () => {
    const filters = { nested: { tags: ['a'] } }
    const { queryKey } = queryOptions({ queryKey: ['users', filters] })
    expect(Object.isFrozen(queryKey[1].nested)).toBe(true)
    expect(Object.isFrozen(queryKey[1].nested.tags)).toBe(true)
    expect(() => { queryKey[1].nested.tags.push('b') }).toThrow(TypeError)
    expect(Object.isFrozen(filters.nested)).toBe(false)
  })

  it.each([true, false])('rejects a non-array queryKey (canonicalize: %s)', (canonicalize) => {
    for (const queryKey of ['users', undefined, null, {}]) {
      const call = () =>
        queryOptions({ queryKey: queryKey as unknown as readonly unknown[] }, { canonicalize })
      expect(call).toThrow(TypeError)
      expect(call).toThrow('Expected queryKey to be an array')
    }
  })

  it('returns the original options when canonicalization is disabled', () => {
    const options = { queryKey: ['users', { z: 1, a: 2 }] as const }
    expect(queryOptions(options, { canonicalize: false })).toBe(options)
  })

  it('rejects non-object options and preserves symbol queryFn such as skipToken', () => {
    for (const bad of [null, undefined, 'users', 42]) {
      expect(() => queryOptions(bad as never)).toThrow(TypeError)
      expect(() => queryOptions(bad as never)).toThrow('Expected options to be an object')
    }
    const skipToken = Symbol('skipToken')
    const opts = queryOptions({ queryKey: ['users', 1], queryFn: skipToken })
    expect(opts.queryFn).toBe(skipToken)
    expect(opts.queryKey).toEqual(['users', 1])
  })

  it('reads options.queryKey getter only once and rejects Array subclasses', () => {
    let calls = 0
    const res = queryOptions({
      get queryKey() {
        return (++calls === 1 ? ['first'] : ['second']) as readonly [string]
      },
      staleTime: 10,
    })
    expect(calls).toBe(1)
    expect(res.queryKey).toEqual(['first'])
    expect(res.staleTime).toBe(10)

    class MyArray extends Array<unknown> {}
    const sub = new MyArray('users', 1)
    expect(() => queryOptions({ queryKey: sub })).toThrow(TypeError)
    expect(() => queryOptions({ queryKey: sub }, { canonicalize: false })).toThrow(TypeError)
  })
})
