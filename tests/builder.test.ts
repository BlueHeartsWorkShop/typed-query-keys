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
