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
    expectTypeOf<QueryFnContext['signal']>().toEqualTypeOf<AbortSignal>()
  })

  it('preserves a callback that receives a richer context, widened key, or skipToken', () => {
    const queryKey = createQueryKeys('users').one(7)
    const queryFn = (context: QueryFnContext<typeof queryKey> & { meta: { source: string } }) =>
      context.meta.source
    expectTypeOf(queryOptions({ queryKey, queryFn }).queryFn).toEqualTypeOf<typeof queryFn>()

    const sharedFn = (ctx: { queryKey: readonly ['users', number]; signal: AbortSignal }) =>
      ctx.signal.aborted ? 0 : ctx.queryKey[1]
    expectTypeOf(queryOptions({ queryKey: ['users', 1], queryFn: sharedFn }).queryFn).toEqualTypeOf<
      typeof sharedFn
    >()

    const inlineSignal = queryOptions({
      queryKey: ['users', 1],
      queryFn: ({ signal }) => signal.aborted,
    })
    expectTypeOf(inlineSignal.queryFn).returns.toEqualTypeOf<boolean>()

    const skipToken: unique symbol = Symbol('skipToken') as never
    const onlySkip = queryOptions({ queryKey: ['users', 1], queryFn: skipToken })
    expectTypeOf(onlySkip.queryFn).toEqualTypeOf<typeof skipToken>()

    const conditional = queryOptions({
      queryKey: ['users', 1],
      queryFn: Math.random() > 0.5 ? ({ queryKey }) => queryKey[1] : skipToken,
    })
    expectTypeOf(conditional.queryKey).toEqualTypeOf<readonly ['users', 1]>()
    expectTypeOf(conditional.queryFn).toEqualTypeOf<
      ((context: QueryFnContext<readonly ['users', 1]>) => 1) | typeof skipToken
    >()

    const tanstackV5Fetcher = (ctx: {
      queryKey: readonly ['users', number]
      signal: AbortSignal
      meta: Record<string, unknown> | undefined
      client: { invalidateQueries(): void }
    }) => ctx.queryKey[1]
    expectTypeOf(
      queryOptions({ queryKey: ['users', 42], queryFn: tanstackV5Fetcher }).queryFn,
    ).toEqualTypeOf<typeof tanstackV5Fetcher>()

    const conditionalReusable = queryOptions({
      queryKey: ['users', 42],
      queryFn: Math.random() > 0.5 ? tanstackV5Fetcher : skipToken,
    })
    expectTypeOf(conditionalReusable.queryFn).toEqualTypeOf<
      typeof tanstackV5Fetcher | typeof skipToken
    >()

    const optionalReusable = queryOptions({
      queryKey: ['users', 42],
      queryFn: Math.random() > 0.5 ? tanstackV5Fetcher : undefined,
    })
    expectTypeOf(optionalReusable.queryFn).toEqualTypeOf<typeof tanstackV5Fetcher | undefined>()

    const inlineMaybeUndef = queryOptions({
      queryKey: ['users', 1],
      queryFn: Math.random() > 0.5 ? ({ queryKey }) => queryKey[1] : undefined,
    })
    expectTypeOf(inlineMaybeUndef.queryFn).toEqualTypeOf<
      ((context: QueryFnContext<readonly ['users', 1]>) => 1) | undefined
    >()

    const noFn = queryOptions({ queryKey: ['users', 42], staleTime: 1 })
    expectTypeOf<'queryFn' extends keyof typeof noFn ? true : false>().toEqualTypeOf<false>()

    const optInlineInput: { queryKey: readonly ['users', 1]; queryFn?: () => number } = {
      queryKey: ['users', 1],
    }
    const optInline = queryOptions(optInlineInput)
    expectTypeOf(optInline.queryKey).toEqualTypeOf<readonly ['users', 1]>()
    expectTypeOf(optInline.queryFn).toEqualTypeOf<(() => number) | undefined>()
    expectTypeOf<{ readonly queryKey: readonly ['users', 1] }>().toExtend<typeof optInline>()

    const optReusableInput: {
      queryKey: readonly ['users', 42]
      queryFn?: typeof tanstackV5Fetcher | typeof skipToken
    } = {
      queryKey: ['users', 42],
    }
    const optReusable = queryOptions(optReusableInput)
    expectTypeOf(optReusable.queryKey).toEqualTypeOf<readonly ['users', 42]>()
    expectTypeOf(optReusable.queryFn).toEqualTypeOf<
      typeof tanstackV5Fetcher | typeof skipToken | undefined
    >()
    expectTypeOf<{ readonly queryKey: readonly ['users', 42] }>().toExtend<typeof optReusable>()

    // Union of multiple compatible reusable fetchers is accepted.
    type RichCtx<K extends readonly unknown[]> = {
      readonly queryKey: K
      readonly client: { id: string }
    }
    const fnA = (ctx: RichCtx<readonly ['users', number]>) => ctx.queryKey[1]
    const fnB = (ctx: RichCtx<readonly ['users', 42]>) => ctx.client.id
    const unionReusable = queryOptions({
      queryKey: ['users', 42],
      queryFn: Math.random() > 0.5 ? fnA : fnB,
    })
    expectTypeOf(unionReusable.queryFn).toEqualTypeOf<typeof fnA | typeof fnB>()

    // Pre-typed mutable tuple becomes readonly on output and works with both inline & reusable fetchers.
    const mutArr: ['users', 42] = ['users', 42]
    const fromMut = queryOptions({ queryKey: mutArr })
    expectTypeOf(fromMut.queryKey).toEqualTypeOf<readonly ['users', 42]>()
    expectTypeOf(fromMut.queryKey).not.toExtend<unknown[]>()

    const fromMutInline = queryOptions({
      queryKey: mutArr,
      queryFn: ({ queryKey }) => {
        expectTypeOf(queryKey).toEqualTypeOf<readonly ['users', 42]>()
        return queryKey[1]
      },
    })
    expectTypeOf(fromMutInline.queryFn).returns.toEqualTypeOf<42>()

    const validMutReusable = (ctx: {
      readonly queryKey: readonly ['users', number]
      readonly client: string
    }) => ctx.queryKey[1]
    expectTypeOf(
      queryOptions({ queryKey: mutArr, queryFn: validMutReusable }).queryFn,
    ).toEqualTypeOf<typeof validMutReusable>()

    const mutNestedVar: ['users', { tags: string[] }] = ['users', { tags: ['a'] }]
    const validNestedReusable = (ctx: {
      readonly queryKey: readonly ['users', { readonly tags: readonly string[] }]
      readonly client: string
    }) => ctx.queryKey[1].tags
    expectTypeOf(
      queryOptions({ queryKey: mutNestedVar, queryFn: validNestedReusable }).queryFn,
    ).toEqualTypeOf<typeof validNestedReusable>()

    // Soundness: reject narrower queryKey, narrower signal (required or optional), and mutable queryKey callbacks.
    const rejectUnsound = () => {
      const narrowKeyFn = (ctx: QueryFnContext<readonly ['users', 42]>) => ctx.queryKey[1]
      // @ts-expect-error narrower queryKey callback must not match wider key
      queryOptions({ queryKey: ['users', 999 as number], queryFn: narrowKeyFn })

      queryOptions({
        queryKey: ['users', 'b' as 'a' | 'b'],
        // @ts-expect-error narrower union member must not match wider union key
        queryFn: (ctx: QueryFnContext<readonly ['users', 'a']>) => ctx.queryKey[1],
      })

      queryOptions({
        queryKey: ['users', 42],
        // @ts-expect-error narrower signal type must not match QueryAbortSignal
        queryFn: (ctx: {
          readonly queryKey: readonly ['users', 42]
          readonly signal: { readonly aborted: true }
        }) => ctx.queryKey[1],
      })

      queryOptions({
        queryKey: ['users', 42],
        // @ts-expect-error narrower optional signal type must not bypass validation
        queryFn: (ctx: {
          readonly queryKey: readonly ['users', number]
          readonly signal?: { readonly aborted: true }
        }) => ctx.queryKey[1],
      })

      queryOptions({
        queryKey: ['users', 42],
        // @ts-expect-error optional undefined-only signal must not bypass validation
        queryFn: (ctx: {
          readonly queryKey: readonly ['users', number]
          readonly signal?: undefined
        }) => ctx.queryKey[1],
      })

      const needsMutable = (ctx: { queryKey: ['users', number] }) => ctx.queryKey.push(999)
      // @ts-expect-error mutable queryKey callback must be rejected
      queryOptions({ queryKey: ['users', 42], queryFn: needsMutable })

      const mutNested = (ctx: { readonly queryKey: readonly ['users', { tags: string[] }] }) =>
        ctx.queryKey[1].tags.push('boom')
      // @ts-expect-error mutable nested array callback must be rejected
      queryOptions({ queryKey: ['users', { tags: ['a'] }], queryFn: mutNested })

      const wrongKeyFn = (ctx: RichCtx<readonly ['posts', number]>) => ctx.queryKey[1]
      queryOptions({
        queryKey: ['users', 42],
        // @ts-expect-error union containing an incompatible fetcher must be rejected
        queryFn: Math.random() > 0.5 ? fnA : wrongKeyFn,
      })
    }
    expectTypeOf(rejectUnsound).toBeFunction()
  })

  it('supports exactOptionalPropertyTypes for all option bags', () => {
    const optMode: 'preserve' | undefined = undefined
    const optStringMode: 'string' | undefined = Math.random() > 0.5 ? 'string' : undefined
    const optBool: boolean | undefined = undefined
    const fromOpt = createQueryKeys('users', { normalizeIds: optMode, canonicalize: optBool })
    expectTypeOf(fromOpt.one(42)).toEqualTypeOf<readonly ['users', 42]>()
    const fromMaybeString = createQueryKeys('users', { normalizeIds: optStringMode })
    expectTypeOf(fromMaybeString.one(42)).toEqualTypeOf<readonly ['users', 42 | string]>()
    const fromMaybeStringCreator = createQueryKeys(
      'users',
      (root) => ({ detail: (id: number) => root.nest('detail').one(id) }),
      { normalizeIds: optStringMode },
    )
    expectTypeOf(fromMaybeStringCreator.detail(1)).toEqualTypeOf<
      readonly ['users', 'detail', number | string]
    >()
    const maybeOpts = Math.random() > 0.5 ? ({ normalizeIds: 'string' } as const) : undefined
    expectTypeOf(createQueryKeys('users', maybeOpts).one(42)).toEqualTypeOf<
      readonly ['users', 42 | string]
    >()
    expectTypeOf(createQueryKeys('users', (b) => b.one(42), maybeOpts)).toEqualTypeOf<
      readonly ['users', 42 | string]
    >()
    const optBag: { normalizeIds?: 'string' } = {}
    expectTypeOf(createQueryKeys('users', optBag).one(42)).toEqualTypeOf<
      readonly ['users', 42 | string]
    >()
    const fromUndef = createQueryKeys('items', { normalizeIds: undefined, canonicalize: undefined })
    expectTypeOf(fromUndef.one(42)).toEqualTypeOf<readonly ['items', 42]>()
    queryOptions({ queryKey: ['users'], queryFn: undefined }, { canonicalize: optBool })
  })
})
