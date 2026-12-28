export type QueryKeyTopic = string

export type QueryKeyPrimitive = string | number | bigint | boolean | null | undefined

export type QueryKeyPart = QueryKeyPrimitive | Record<string, unknown> | readonly unknown[] | object

export type QueryKey = readonly unknown[]

export type NormalizeIdsMode = 'preserve' | 'string'

export type ResolvedNormalizeIdsMode<N extends NormalizeIdsMode | undefined> =
  N extends undefined ? 'preserve' : N

export type QueryKeyOptions<N extends NormalizeIdsMode | undefined = 'preserve'> = [N] extends [
  'string',
]
  ? ['string'] extends [N]
    ? { normalizeIds: 'string'; canonicalize?: boolean | undefined }
    : { normalizeIds?: N; canonicalize?: boolean | undefined }
  : { normalizeIds?: N; canonicalize?: boolean | undefined }

export type ExtractNormalizeIdsMode<TOptions> = TOptions extends undefined
  ? 'preserve'
  : TOptions extends { readonly normalizeIds: infer N }
    ? ResolvedNormalizeIdsMode<Extract<N, NormalizeIdsMode | undefined>>
    : TOptions extends { readonly normalizeIds?: infer N }
      ? 'normalizeIds' extends keyof TOptions
        ? ResolvedNormalizeIdsMode<Extract<N, NormalizeIdsMode | undefined> | undefined>
        : 'preserve'
      : 'preserve'

export type NormalizedPart<T, N extends NormalizeIdsMode> = N extends 'string'
  ? T extends number | bigint
    ? string
    : T
  : T

export type NormalizedTuple<Parts extends readonly unknown[], N extends NormalizeIdsMode> = {
  readonly [Index in keyof Parts]: NormalizedPart<Parts[Index], N>
}

export interface QueryKeyBuilder<
  Prefix extends QueryKey,
  N extends NormalizeIdsMode = 'preserve',
> {
  readonly all: Prefix
  readonly topic: Prefix
  one<const ID extends QueryKeyPart>(id: ID): readonly [...Prefix, NormalizedPart<ID, N>]
  make<const IDs extends readonly QueryKeyPart[]>(ids: IDs): readonly [
    ...Prefix,
    ...NormalizedTuple<IDs, N>,
  ]
  scope<const Parts extends readonly QueryKeyPart[]>(
    ...parts: Parts
  ): QueryKeyBuilder<readonly [...Prefix, ...NormalizedTuple<Parts, N>], N>
  nest<const SubTopic extends string>(
    subTopic: SubTopic,
  ): QueryKeyBuilder<readonly [...Prefix, SubTopic], N>
  nest<const SubTopic extends string, T>(
    subTopic: SubTopic,
    creator: QueryKeyCreator<readonly [...Prefix, SubTopic], T, N>,
  ): T
}

export type QueryKeyCreator<Prefix extends QueryKey, T, N extends NormalizeIdsMode = 'preserve'> =
  (builder: QueryKeyBuilder<Prefix, N>) => T

export interface MatchQueryKeyOptions {
  exact?: boolean | undefined
  partialObjectMatch?: boolean | undefined
}

// The environment's AbortSignal when one is declared (DOM, @types/node), otherwise a minimal shape.
export type QueryAbortSignal = typeof globalThis extends {
  AbortSignal: abstract new (...args: never[]) => infer Signal
}
  ? Signal
  : { readonly aborted: boolean; readonly reason?: unknown }

export interface QueryFnContext<TQueryKey extends QueryKey = QueryKey> {
  readonly queryKey: TQueryKey
  readonly signal: QueryAbortSignal
  readonly meta?: Record<string, unknown> | undefined
}

export type InferQueryKey<T> =
  T extends QueryKey ? T
  : T extends (...args: never[]) => infer Result ? InferQueryKey<Result>
  : T extends { readonly queryKey: infer Key extends QueryKey } ? Key
  : T extends { readonly all: infer Key extends QueryKey } ? Key
  : never
