import { runInNewContext } from 'node:vm'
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
    expect(matchesQueryKey([new Date(123)], [new Date(456)])).toBe(false)
    expect(matchesQueryKey([/test/g], [/test/i])).toBe(false)
    expect(matchesQueryKey([[1, 2]], [[1]])).toBe(false)
    expect(matchesQueryKey([[1, 2]], [[2, 1]])).toBe(false)
    expect(matchesQueryKey([[{ a: 1, b: 2 }]], [[{ a: 1 }]])).toBe(true)
  })

  it.each([
    ['-0 and +0', -0, 0],
    ['+0 and -0', 0, -0],
    ['nested -0', { page: [-0] }, { page: [0] }],
    ['NaN', NaN, NaN],
    ['epoch dates built from -0', new Date(0), new Date(-0)],
    ['invalid dates', new Date(NaN), new Date('nope')],
  ])('uses SameValueZero for %s', (_name, value, pattern) => {
    expect(matchesQueryKey([value], [pattern])).toBe(true)
    expect(matchesQueryKey([value], [pattern], { exact: true })).toBe(true)
  })

  it('does not match an invalid date with a valid one', () => {
    expect(matchesQueryKey([new Date(NaN)], [new Date(0)])).toBe(false)
  })

  it('matches plain objects across realms', () => {
    const foreign = runInNewContext("['users', { b: 2, a: { c: [1] } }]") as unknown[]
    const local = ['users', { a: { c: [1] }, b: 2 }]
    expect(matchesQueryKey(foreign, local, { exact: true })).toBe(true)
    expect(matchesQueryKey(local, foreign, { exact: true })).toBe(true)
    expect(matchesQueryKey(foreign, ['users', { b: 2 }])).toBe(true)
    expect(matchesQueryKey(foreign, ['users', { b: 3 }])).toBe(false)
  })

  it('matches dates across realms by timestamp', () => {
    const foreign = runInNewContext('new Date(1700000000000)')
    const local = new Date(1700000000000)
    expect(matchesQueryKey([foreign], [local], { exact: true })).toBe(true)
    expect(matchesQueryKey([local], [foreign], { exact: true })).toBe(true)
    expect(matchesQueryKey([foreign], [new Date(0)])).toBe(false)
  })

  it('matches invalid dates across realms only with each other', () => {
    const foreign = runInNewContext('new Date(NaN)')
    expect(matchesQueryKey([foreign], [new Date(NaN)])).toBe(true)
    expect(matchesQueryKey([new Date(NaN)], [foreign])).toBe(true)
    expect(matchesQueryKey([foreign], [new Date(0)])).toBe(false)
  })

  it('matches regular expressions across realms by source and flags', () => {
    const foreign = runInNewContext('/hello/gi')
    expect(matchesQueryKey([foreign], [/hello/gi], { exact: true })).toBe(true)
    expect(matchesQueryKey([/hello/gi], [foreign], { exact: true })).toBe(true)
    expect(matchesQueryKey([foreign], [/hello/g])).toBe(false)
  })

  it.each<[string, unknown, unknown]>([
    ['a tagged Date', { [Symbol.toStringTag]: 'Date', getTime: () => 0 }, new Date(0)],
    ['a tagged RegExp', { [Symbol.toStringTag]: 'RegExp', source: 'a', flags: 'g' }, /a/g],
    ['a Date prototype heir', Object.create(Date.prototype), new Date(0)],
    ['a RegExp prototype heir', Object.create(RegExp.prototype), /(?:)/],
  ])('does not match %s with the real thing', (_name, spoof, real) => {
    expect(matchesQueryKey([spoof], [real])).toBe(false)
    expect(matchesQueryKey([real], [spoof])).toBe(false)
  })

  it.each(['users', 1, null, undefined, { 0: 'users', length: 1 }])(
    'returns false for the non-array runtime input %o',
    (input) => {
      const invalid = input as unknown as readonly unknown[]
      expect(matchesQueryKey(invalid, ['users'])).toBe(false)
      expect(matchesQueryKey(['users'], invalid)).toBe(false)
      expect(matchesQueryKey(invalid, invalid, { exact: true })).toBe(false)
    },
  )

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
