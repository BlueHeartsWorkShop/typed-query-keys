import { canonicalizeKey } from './canonicalize'
import type {
  NormalizeIdsMode,
  NormalizedTuple,
  QueryKey,
  QueryKeyBuilder,
  QueryKeyCreator,
  QueryKeyOptions,
  QueryKeyPart,
  QueryKeyTopic,
} from './types'

function build<Prefix extends QueryKey, N extends NormalizeIdsMode>(
  prefix: Prefix,
  normalizeIds: N | undefined,
  canonicalize: boolean,
): QueryKeyBuilder<Prefix, N> {
  function make<const Parts extends readonly QueryKeyPart[]>(
    parts: Parts,
  ): readonly [...Prefix, ...NormalizedTuple<Parts, N>] {
    if (!Array.isArray(parts)) throw new TypeError('Expected parts to be an array')
    const normalized = parts.map((part) =>
      normalizeIds === 'string' && (typeof part === 'number' || typeof part === 'bigint')
        ? String(part)
        : part,
    ) as unknown as NormalizedTuple<Parts, N>
    // The prefix is already canonical and frozen; only the new parts need processing.
    const added = canonicalize ? canonicalizeKey(normalized) : normalized
    return Object.freeze([...prefix, ...added] as const)
  }

  function nest<const SubTopic extends string>(
    subTopic: SubTopic,
  ): QueryKeyBuilder<readonly [...Prefix, SubTopic], N>
  function nest<const SubTopic extends string, T>(
    subTopic: SubTopic,
    creator: QueryKeyCreator<readonly [...Prefix, SubTopic], T, N>,
  ): T
  function nest<const SubTopic extends string, T>(
    subTopic: SubTopic,
    creator?: QueryKeyCreator<readonly [...Prefix, SubTopic], T, N>,
  ): T | QueryKeyBuilder<readonly [...Prefix, SubTopic], N> {
    const key = Object.freeze([...prefix, subTopic] as const)
    const nested = build(key, normalizeIds, canonicalize)
    return creator ? creator(nested) : nested
  }

  const builder: QueryKeyBuilder<Prefix, N> = {
    all: prefix,
    topic: prefix,
    one: (id) => make([id]),
    make,
    scope: (...parts) => build(make(parts), normalizeIds, canonicalize),
    nest,
  }
  return Object.freeze(builder)
}

export function createQueryKeys<
  const Topic extends QueryKeyTopic,
  N extends NormalizeIdsMode = 'preserve',
>(topic: Topic, options?: QueryKeyOptions<N>): QueryKeyBuilder<readonly [Topic], N>
export function createQueryKeys<
  const Topic extends QueryKeyTopic,
  T,
  N extends NormalizeIdsMode = 'preserve',
>(topic: Topic, creator: QueryKeyCreator<readonly [Topic], T, N>, options?: QueryKeyOptions<N>): T
export function createQueryKeys<
  const Topic extends QueryKeyTopic,
  T,
  N extends NormalizeIdsMode = 'preserve',
>(
  topic: Topic,
  creatorOrOptions?: QueryKeyCreator<readonly [Topic], T, N> | QueryKeyOptions<N>,
  options?: QueryKeyOptions<N>,
): T | QueryKeyBuilder<readonly [Topic], N> {
  const config = typeof creatorOrOptions === 'function' ? options : creatorOrOptions
  const builder = build(Object.freeze([topic] as const), config?.normalizeIds, config?.canonicalize ?? true)
  return typeof creatorOrOptions === 'function' ? creatorOrOptions(builder) : builder
}

export function mergeQueryKeys<const T extends Record<string, unknown>>(keys: T): Readonly<T> {
  return Object.freeze({ ...keys })
}
