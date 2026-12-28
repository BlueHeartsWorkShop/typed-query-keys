import { describe, expectTypeOf, it } from 'vitest'
import createQueryKeys, {
  canonicalizeKey,
  mergeQueryKeys,
  queryOptions,
  type InferQueryKey,
  type NormalizedTuple,
  type QueryAbortSignal,
  type QueryFnContext,
  type QueryKeyOptions,
} from '../src'

describe('query key inference', () => {
  it('infers readonly literal tuples with preserve mode', () => {
    const users = createQueryKeys('users')
    expectTypeOf(users.all).toEqualTypeOf<readonly ['users']>()
    expectTypeOf(users.topic).toEqualTypeOf<readonly ['users']>()
    expectTypeOf(users.one(42)).toEqualTypeOf<readonly ['users', 42]>()
    expectTypeOf(users.one(42n)).toEqualTypeOf<readonly ['users', 42n]>()
    expectTypeOf(users.make(['list', { active: true }, [1, 2]])).toEqualTypeOf<
      readonly ['users', 'list', { readonly active: true }, readonly [1, 2]]
    >()
    expectTypeOf(users.scope(42, 'posts').nest('list').one(null)).toEqualTypeOf<
      readonly ['users', 42, 'posts', 'list', null]
    >()
    expectTypeOf(createQueryKeys('users', { normalizeIds: 'preserve' }).one(42))
      .toEqualTypeOf<readonly ['users', 42]>()
    expectTypeOf(canonicalizeKey(['users', 42])).toEqualTypeOf<readonly ['users', 42]>()
  })

  it('normalizes only direct numeric and bigint parts and infers creator results', () => {
    const config: QueryKeyOptions<'string'> = { normalizeIds: 'string' }
    const users = createQueryKeys('users', config)
    expectTypeOf(users.one(1n)).toEqualTypeOf<readonly ['users', string]>()
    expectTypeOf(users.make([1, 2n, 'name', { id: 1n }])).toEqualTypeOf<
      readonly ['users', string, string, 'name', { readonly id: 1n }]
    >()
    expectTypeOf(users.scope(1n, false).all).toEqualTypeOf<readonly ['users', string, false]>()
    expectTypeOf(users.nest('posts', (posts) => posts.one(1))).toEqualTypeOf<
      readonly ['users', 'posts', string]
    >()

    const registry = createQueryKeys('users', (root) => ({
      all: root.all,
      detail: (id: number) => root.nest('detail').one(id),
    }), { normalizeIds: 'string' })
    expectTypeOf(registry.detail(1)).toEqualTypeOf<readonly ['users', 'detail', string]>()
    expectTypeOf<InferQueryKey<typeof registry.detail>>().toEqualTypeOf<
      readonly ['users', 'detail', string]
    >()
    expectTypeOf<InferQueryKey<typeof users>>().toEqualTypeOf<readonly ['users']>()
    expectTypeOf<InferQueryKey<typeof registry.all>>().toEqualTypeOf<readonly ['users']>()
    expectTypeOf<InferQueryKey<number>>().toBeNever()

    const merged = mergeQueryKeys({ users, registry })
    expectTypeOf(merged).toEqualTypeOf<Readonly<{ users: typeof users; registry: typeof registry }>>()
  })

  it('keeps an inline queryKey and its queryFn context precise while retaining extra options', () => {
    const options = queryOptions({
      queryKey: ['users', 42],
      queryFn: async (context) => {
        expectTypeOf(context).toEqualTypeOf<QueryFnContext<readonly ['users', 42]>>()
        return { id: context.queryKey[1] }
      },
      staleTime: 60_000,
      enabled: true,
      select: (user: { id: 42 }) => user.id,
    })
    expectTypeOf(options.queryKey).toEqualTypeOf<readonly ['users', 42]>()
    expectTypeOf(options.queryFn).returns.toEqualTypeOf<Promise<{ id: 42 }>>()
    expectTypeOf(options.staleTime).toEqualTypeOf<number>()
    expectTypeOf(options.enabled).toEqualTypeOf<boolean>()
    expectTypeOf(options.select).toEqualTypeOf<(user: { id: 42 }) => 42>()
    expectTypeOf<InferQueryKey<typeof options>>().toEqualTypeOf<readonly ['users', 42]>()
    expectTypeOf(queryOptions({ queryKey: createQueryKeys('users').one(7) }).queryKey)
      .toEqualTypeOf<readonly ['users', 7]>()
  })

  it('produces readonly tuples even from mutable tuple input', () => {
    expectTypeOf<NormalizedTuple<[1, 'a'], 'preserve'>>().toEqualTypeOf<readonly [1, 'a']>()
    expectTypeOf<NormalizedTuple<[1, 'a'], 'string'>>().toEqualTypeOf<readonly [string, 'a']>()
    expectTypeOf<NormalizedTuple<[1, 'a'], 'preserve'>>().not.toExtend<unknown[]>()
  })

  it('returns a readonly literal queryKey tuple from queryOptions', () => {
    const options = queryOptions({ queryKey: ['users', 42], staleTime: 1 })
    expectTypeOf(options.queryKey).toEqualTypeOf<readonly ['users', 42]>()
    expectTypeOf(options.queryKey).not.toExtend<unknown[]>()
    expectTypeOf(options.staleTime).toEqualTypeOf<number>()

    const assign = () => {
      // @ts-expect-error queryKey is a readonly property
      options.queryKey = ['users', 42]
    }
    expectTypeOf(assign).toBeFunction()
  })

  it('types signal as the ambient AbortSignal when one is declared', () => {
    expectTypeOf<QueryAbortSignal>().toEqualTypeOf<AbortSignal>()
    expectTypeOf<QueryFnContext['signal']>().toEqualTypeOf<AbortSignal | undefined>()
  })

  it('preserves a callback that receives a richer context from the consumer', () => {
    const queryKey = createQueryKeys('users').one(7)
    const queryFn = (context: QueryFnContext<typeof queryKey> & { meta: { source: string } }) =>
      context.meta.source
    expectTypeOf(queryOptions({ queryKey, queryFn }).queryFn).toEqualTypeOf<typeof queryFn>()
  })
})
