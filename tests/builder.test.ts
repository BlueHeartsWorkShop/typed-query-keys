import { describe, expect, it } from 'vitest'
import createQueryKeys, { createQueryKeys as namedCreate, mergeQueryKeys } from '../src'

describe('createQueryKeys', () => {
  it('exposes the same frozen prefix as all and topic', () => {
    const users = createQueryKeys('users')
    expect(namedCreate).toBe(createQueryKeys)
    expect(users.all).toEqual(['users'])
    expect(users.topic).toBe(users.all)
    expect(Object.isFrozen(users.all)).toBe(true)
    expect(users.one(42)).toEqual(['users', 42])
    expect(Object.isFrozen(users.one(42))).toBe(true)
    expect(users.make([42, true, null, undefined])).toEqual(['users', 42, true, null, undefined])
    expect(users.make([])).toEqual(users.all)
  })

  it.each(['42', 42, { 0: 'a', length: 1 }, null, undefined])(
    'throws a TypeError when make receives the non-array %o',
    (input) => {
      for (const canonicalize of [true, false]) {
        const users = createQueryKeys('users', { canonicalize })
        expect(() => users.make(input as never)).toThrow(TypeError)
        expect(() => users.make(input as never)).toThrow('Expected parts to be an array')
      }
    },
  )

  it('inherits options through creators, scopes, and nested topics', () => {
    const users = createQueryKeys('users', (root) => ({
      all: root.all,
      profile: (id: bigint) => root.scope(id).nest('profile'),
      posts: root.nest('posts', (posts) => posts.scope(3)),
    }), { normalizeIds: 'string' })

    expect(users.profile(5n).one(8)).toEqual(['users', '5', 'profile', '8'])
    const filters = { z: 4, a: 1n }
    const key = users.posts.make([2n, filters, [9]])
    expect(key).toEqual(['users', 'posts', '3', '2', { a: 1n, z: 4 }, [9]])
    expect(Object.keys(key[4])).toEqual(['a', 'z'])
    expect(Object.isFrozen(key)).toBe(true)
    expect(Object.isFrozen(users.posts.all)).toBe(true)
  })

  it('can disable canonicalization while keeping generated tuples frozen', () => {
    const filters = { z: true, a: false }
    const key = createQueryKeys('users', { canonicalize: false }).scope(filters).nest('list').all
    expect(key[1]).toBe(filters)
    expect(Object.keys(key[1])).toEqual(['z', 'a'])
    expect(Object.isFrozen(key)).toBe(true)
  })

  it('preserves sparse array holes in make without materializing them', () => {
    for (const canonicalize of [true, false]) {
      const users = createQueryKeys('users', { canonicalize })
      // eslint-disable-next-line no-sparse-arrays
      const sparse = [1, , 3]
      const key = users.make(sparse)
      expect(key.length).toBe(4)
      expect(key[0]).toBe('users')
      expect(key[1]).toBe(1)
      expect(Object.hasOwn(key, 2)).toBe(false)
      expect(key[3]).toBe(3)
      expect(Object.isFrozen(key)).toBe(true)

      const big = new Array<string>(100_000)
      big[0] = 'x'
      const bigKey = users.make(big)
      expect(bigKey.length).toBe(100_001)
      expect(bigKey[1]).toBe('x')
      expect(Object.hasOwn(bigKey, 50_000)).toBe(false)
    }

    // Even max-size sparse arrays run in O(own enumerable keys) and ignore non-enumerable indices.
    const huge = new Array<string>(50_000_000)
    const start = performance.now()
    const hugeKey = createQueryKeys('u').make(huge)
    expect(hugeKey.length).toBe(50_000_001)
    expect(performance.now() - start).toBeLessThan(100)

    const hidden = new Array<string>(1)
    Object.defineProperty(hidden, 0, { value: 'secret', enumerable: false })
    const hiddenKey = createQueryKeys('users').make(hidden)
    expect(Object.hasOwn(hiddenKey, 1)).toBe(false)

    // Custom Array subclasses with hostile map/Symbol.species cannot hijack make().
    class HostileArray extends Array<string> {
      override map(): never {
        throw new Error('map should not be called')
      }
    }
    const hostile = new HostileArray('a', 'b')
    expect(createQueryKeys('users').make(hostile)).toEqual(['users', 'a', 'b'])

    // Overflow beyond 2^32 - 1 throws RangeError cleanly.
    const maxLen = new Array<string>(0xffff_ffff)
    expect(() => createQueryKeys('users').make(maxLen)).toThrow(RangeError)
  })

  it('rejects non-string topics, subTopics, and non-object mergeQueryKeys inputs', () => {
    for (const bad of [123, null, undefined, {}, []]) {
      expect(() => createQueryKeys(bad as never)).toThrow(TypeError)
      expect(() => createQueryKeys('users').nest(bad as never)).toThrow(TypeError)
    }
    for (const bad of [null, undefined, 'users', 123, []]) {
      expect(() => mergeQueryKeys(bad as never)).toThrow(TypeError)
    }
  })
})

describe('deep immutability', () => {
  type Filters = { nested: { page: number }; tags: string[] }
  const filters = (): Filters => ({ nested: { page: 1 }, tags: ['a'] })

  it.each([
    ['one', (input: Filters) => createQueryKeys('users').one(input)],
    ['make', (input: Filters) => createQueryKeys('users').make([input])],
    ['scope', (input: Filters) => createQueryKeys('users').scope(input).all],
  ])('rejects nested mutation of keys from %s', (_name, create) => {
    const key = create(filters())
    const part = key[1] as Filters
    expect(() => { part.nested.page = 2 }).toThrow(TypeError)
    expect(() => { part.tags.push('b') }).toThrow(TypeError)
    expect(() => { (part as unknown as Record<string, unknown>).extra = true }).toThrow(TypeError)
    expect(part).toEqual(filters())
  })

  it('never lets a returned key corrupt a shared scope prefix', () => {
    const input = filters()
    const scoped = createQueryKeys('users').scope(input)
    const first = scoped.one(1)
    expect(() => { (first[1] as Filters).tags.push('b') }).toThrow(TypeError)

    // The caller still owns the input, and mutating it does not reach the keys.
    expect(Object.isFrozen(input)).toBe(false)
    expect(Object.isFrozen(input.nested)).toBe(false)
    input.nested.page = 99
    input.tags.push('c')

    expect(scoped.all).toEqual(['users', filters()])
    expect(scoped.one(2)).toEqual(['users', filters(), 2])
    expect(scoped.nest('list').all).toEqual(['users', filters(), 'list'])
  })

  it('reuses the canonical prefix instead of cloning it again', () => {
    const scoped = createQueryKeys('users').scope(filters())
    const prefix = scoped.all[1]
    expect(scoped.one(1)[1]).toBe(prefix)
    expect(scoped.make([1, 2])[1]).toBe(prefix)
    expect(scoped.scope('posts').all[1]).toBe(prefix)
  })

  it('freezes root, scoped, and nested builder objects', () => {
    const users = createQueryKeys('users')
    for (const builder of [users, users.scope(1), users.nest('posts')]) {
      expect(Object.isFrozen(builder)).toBe(true)
      expect(() => { (builder as unknown as { one: unknown }).one = null }).toThrow(TypeError)
    }
  })
})

describe('mergeQueryKeys', () => {
  it('returns a frozen shallow copy of the supplied groups', () => {
    const users = createQueryKeys('users')
    const projects = createQueryKeys('projects')
    const input = { users, projects }
    const merged = mergeQueryKeys(input)
    expect(merged).not.toBe(input)
    expect(merged.users).toBe(users)
    expect(merged.projects).toBe(projects)
    expect(Object.isFrozen(merged)).toBe(true)
    expect(Object.isFrozen(input)).toBe(false)
  })
})
