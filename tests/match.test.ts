import { describe, expect, it } from 'vitest'
import { matchesQueryKey } from '../src'

describe('matchesQueryKey', () => {
  it('matches prefixes and checks the full key in exact mode', () => {
    expect(matchesQueryKey(['users', 1], ['users'])).toBe(true)
    expect(matchesQueryKey(['users', 1], ['users'], { exact: true })).toBe(false)
    expect(matchesQueryKey(['users', 1], ['users', 1], { exact: true })).toBe(true)
    expect(matchesQueryKey(['users'], ['users', 1])).toBe(false)
    expect(matchesQueryKey(['users'], [])).toBe(true)
    expect(matchesQueryKey(['users'], ['posts'])).toBe(false)
  })

  it('matches recursive object subsets by default and compares complete objects when requested', () => {
    const key = ['users', { z: 1, filters: { active: true, role: 'admin' } }]
    const subset = ['users', { filters: { active: true } }]
    const reordered = ['users', { filters: { role: 'admin', active: true }, z: 1 }]
    expect(matchesQueryKey(key, subset)).toBe(true)
    expect(matchesQueryKey(subset, key)).toBe(false)
    expect(matchesQueryKey(key, subset, { exact: true, partialObjectMatch: true })).toBe(false)
    expect(matchesQueryKey(key, subset, { partialObjectMatch: false })).toBe(false)
    expect(matchesQueryKey(key, reordered, { exact: true })).toBe(true)
    expect(matchesQueryKey([{}], [{ missing: undefined }])).toBe(false)
  })

  it('compares primitives, dates, regular expressions, and ordered nested arrays', () => {
    const key = [NaN, 9n, new Date(123), /test/gi, [{ a: 1, b: 2 }, 'last']]
    expect(matchesQueryKey(key, [NaN, 9n, new Date(123), /test/ig, [{ b: 2, a: 1 }, 'last']], {
      exact: true,
    })).toBe(true)
    expect(matchesQueryKey(key, [NaN, 9])).toBe(false)
    expect(matchesQueryKey([0], [-0])).toBe(false)
    expect(matchesQueryKey([new Date(123)], [new Date(456)])).toBe(false)
    expect(matchesQueryKey([/test/g], [/test/i])).toBe(false)
    expect(matchesQueryKey([[1, 2]], [[1]])).toBe(false)
    expect(matchesQueryKey([[1, 2]], [[2, 1]])).toBe(false)
    expect(matchesQueryKey([[{ a: 1, b: 2 }]], [[{ a: 1 }]])).toBe(true)
  })

  it('terminates when cyclic objects match or differ', () => {
    const left = { next: {}, value: 1 }
    const right = { next: {}, value: 1 }
    left.next = left
    right.next = right
    expect(matchesQueryKey([left], [right], { exact: true })).toBe(true)
    right.value = 2
    expect(matchesQueryKey([left], [right])).toBe(false)
  })
})
