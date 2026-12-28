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

  it('returns the original options when canonicalization is disabled', () => {
    const options = { queryKey: ['users', { z: 1, a: 2 }] as const }
    expect(queryOptions(options, { canonicalize: false })).toBe(options)
  })
})
