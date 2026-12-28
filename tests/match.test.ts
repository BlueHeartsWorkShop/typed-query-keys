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

  it('avoids exponential blowup on diamond DAGs and stack overflow on deep chains', () => {
    let leftDag: Record<string, unknown> = { leaf: 1 }
    let rightDag: Record<string, unknown> = { leaf: 1 }
    for (let i = 0; i < 30; i++) {
      leftDag = { l: leftDag, r: leftDag }
      rightDag = { l: rightDag, r: rightDag }
    }
    const start = performance.now()
    expect(matchesQueryKey([leftDag], [rightDag], { exact: true })).toBe(true)
    expect(performance.now() - start).toBeLessThan(100)

    let leftChain: Record<string, unknown> = { leaf: 1 }
    let rightChain: Record<string, unknown> = { leaf: 1 }
    for (let i = 0; i < 5000; i++) {
      leftChain = { next: leftChain }
      rightChain = { next: rightChain }
    }
    expect(matchesQueryKey([leftChain], [rightChain], { exact: true })).toBe(true)
  })

  it('matches foreign-realm plain objects with Symbol.toStringTag and checks outer array extra keys in exact mode', () => {
    const foreign = runInNewContext('({ [Symbol.toStringTag]: "Filter", z: 1, a: 2 })')
    const local = { [Symbol.toStringTag]: 'Filter', a: 2, z: 1 }
    expect(matchesQueryKey([foreign], [local], { exact: true })).toBe(true)

    const o1 = Object.assign(['users'], { tag: 'a' })
    const o2 = Object.assign(['users'], { tag: 'b' })
    expect(matchesQueryKey(o1, o2, { exact: true })).toBe(false)
    expect(matchesQueryKey([o1], [o2], { exact: true })).toBe(false)
    expect(matchesQueryKey(o1, ['users'], { exact: true })).toBe(false)
    expect(matchesQueryKey(o1, Object.assign(['users'], { tag: 'a' }), { exact: true })).toBe(true)

    // Non-enumerable indices and Array.prototype behave consistently at outer and nested levels.
    const nonEnum = new Array<number>(1)
    Object.defineProperty(nonEnum, 0, { value: 1, enumerable: false })
    expect(matchesQueryKey(nonEnum, [1], { exact: true })).toBe(false)
    expect(matchesQueryKey([nonEnum], [[1]], { exact: true })).toBe(false)
    expect(matchesQueryKey(nonEnum, new Array(1), { exact: true })).toBe(true)
    expect(matchesQueryKey([Array.prototype], [{}], { exact: true })).toBe(false)

    // Cross-realm Date/RegExp match even with overridden Symbol.toStringTag.
    const taggedDate = runInNewContext(
      'Object.assign(new Date(1234), { [Symbol.toStringTag]: "CustomDate" })',
    )
    const taggedRegExp = runInNewContext(
      'Object.assign(/abc/gi, { [Symbol.toStringTag]: "CustomRegExp" })',
    )
    expect(matchesQueryKey([taggedDate], [new Date(1234)], { exact: true })).toBe(true)
    expect(matchesQueryKey([taggedRegExp], [/abc/gi], { exact: true })).toBe(true)

    // Huge sparse arrays match in O(own keys) without dense iteration.
    const sparseStart = performance.now()
    expect(matchesQueryKey(new Array(50_000_000), new Array(50_000_000))).toBe(true)
    expect(performance.now() - sparseStart).toBeLessThan(100)

    // Extra non-index properties on arrays behave consistently in both exact and prefix modes.
    expect(matchesQueryKey(Object.assign([1], { extra: 'foo' }), [1], { exact: false })).toBe(false)
    expect(matchesQueryKey([1], Object.assign([1], { extra: 'foo' }), { exact: false })).toBe(false)

    // RegExp flag comparison reads internal slots, immune to spoofed/throwing own properties.
    const spoofedFlag = /abc/
    Object.defineProperty(spoofedFlag, 'global', {
      get() {
        throw new Error('should not be called')
      },
    })
    expect(matchesQueryKey([spoofedFlag], [/abc/], { exact: true })).toBe(true)
    expect(matchesQueryKey([spoofedFlag], [/abc/g], { exact: true })).toBe(false)
  })

  it('does not match local or cross-realm Object.prototype with plain objects', () => {
    const foreignProto = runInNewContext('Object.prototype')
    expect(matchesQueryKey([Object.prototype], [{}], { exact: true })).toBe(false)
    expect(matchesQueryKey([{}], [Object.prototype], { exact: true })).toBe(false)
    expect(matchesQueryKey([foreignProto], [{}], { exact: true })).toBe(false)
    expect(matchesQueryKey([{}], [foreignProto], { exact: true })).toBe(false)
    expect(matchesQueryKey([Object.prototype], [Object.prototype], { exact: true })).toBe(true)
    expect(matchesQueryKey([foreignProto], [foreignProto], { exact: true })).toBe(true)
  })

  it('matches JSON.parse prototype-pollution keys safely as own properties', () => {
    const left = JSON.parse(
      '{"__proto__":{"b":2,"a":1},"constructor":{"d":4,"c":3},"prototype":{"f":6,"e":5}}',
    ) as Record<string, unknown>
    const right = JSON.parse(
      '{"prototype":{"e":5,"f":6},"constructor":{"c":3,"d":4},"__proto__":{"a":1,"b":2}}',
    ) as Record<string, unknown>
    expect(matchesQueryKey([left], [right], { exact: true })).toBe(true)
    expect(matchesQueryKey([left], [JSON.parse('{"__proto__":{"a":1}}')])).toBe(true)
    expect(matchesQueryKey([left], [JSON.parse('{"__proto__":{"a":999}}')])).toBe(false)
    expect(({} as Record<string, unknown>).a).toBeUndefined()
  })

  it('matches enumerable Symbol keys on plain objects', () => {
    const sym = Symbol('filter')
    expect(matchesQueryKey([{ [sym]: { a: 1, b: 2 }, x: 1 }], [{ [sym]: { a: 1 } }])).toBe(true)
    expect(matchesQueryKey([{ [sym]: 1 }], [{ [sym]: 2 }])).toBe(false)
    expect(matchesQueryKey([{ [sym]: 1 }], [{}], { exact: true })).toBe(false)
    expect(matchesQueryKey([{}], [{ [sym]: 1 }])).toBe(false)
  })

  it('terminates on top-level circular arrays', () => {
    const left: unknown[] = []
    const right: unknown[] = []
    left.push(left)
    right.push(right)
    expect(matchesQueryKey(left, right, { exact: true })).toBe(true)
    expect(matchesQueryKey(left, right, { exact: false })).toBe(true)
    right[0] = ['different']
    expect(matchesQueryKey(left, right, { exact: true })).toBe(false)
  })
})
