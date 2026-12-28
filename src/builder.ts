import { canonicalizeKey, enumerableKeys } from './canonicalize'
import type {
  ExtractNormalizeIdsMode,
  NormalizeIdsMode,
  NormalizedTuple,
  QueryKey,
  QueryKeyBuilder,
  QueryKeyCreator,
  QueryKeyOptions,
  QueryKeyPart,
  QueryKeyTopic,
} from './types'

const MAX_ARRAY_LENGTH = 0xffff_ffff

function isArrayIndex(key: PropertyKey, length: number): number {
  if (typeof key !== 'string') return -1
  const index = Number(key)
  return Number.isInteger(index) && index >= 0 && index < length && String(index) === key
    ? index
    : -1
}

function concatPreservingHoles(
  prefix: readonly unknown[],
  added: readonly unknown[],
): readonly unknown[] {
  const offset = prefix.length
  const totalLength = offset + added.length
  if (totalLength > MAX_ARRAY_LENGTH) {
    throw new RangeError('Query key length exceeds maximum array length')
  }
  const result = new Array<unknown>(totalLength)
  for (const key of enumerableKeys(prefix)) {
    const index = isArrayIndex(key, offset)
    if (index < 0) continue
    Object.defineProperty(result, key, {
      value: Reflect.get(prefix, key),
      enumerable: true,
      configurable: true,
      writable: true,
    })
  }
  for (const key of enumerableKeys(added)) {
    const index = isArrayIndex(key, added.length)
    if (index < 0) continue
    Object.defineProperty(result, String(index + offset), {
      value: Reflect.get(added, key),
      enumerable: true,
      configurable: true,
      writable: true,
    })
  }
  return Object.freeze(result)
}

function build<Prefix extends QueryKey, N extends NormalizeIdsMode>(
  prefix: Prefix,
  normalizeIds: N | undefined,
  canonicalize: boolean,
): QueryKeyBuilder<Prefix, N> {
  function make<const Parts extends readonly QueryKeyPart[]>(
    parts: Parts,
  ): readonly [...Prefix, ...NormalizedTuple<Parts, N>] {
    if (!Array.isArray(parts)) throw new TypeError('Expected parts to be an array')
    if (prefix.length + parts.length > MAX_ARRAY_LENGTH) {
      throw new RangeError('Query key length exceeds maximum array length')
    }
    const normalized = new Array<unknown>(parts.length)
    for (const key of enumerableKeys(parts)) {
      const index = isArrayIndex(key, parts.length)
      if (index < 0) continue
      const part = Reflect.get(parts, key)
      const value =
        normalizeIds === 'string' && (typeof part === 'number' || typeof part === 'bigint')
          ? String(part)
          : part
      Object.defineProperty(normalized, key, {
        value,
        enumerable: true,
        configurable: true,
        writable: true,
      })
    }
    // The prefix is already canonical and frozen; only the new parts need processing.
    const added = canonicalize ? canonicalizeKey(normalized) : normalized
    return concatPreservingHoles(prefix, added) as readonly [...Prefix, ...NormalizedTuple<Parts, N>]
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
    if (typeof subTopic !== 'string') throw new TypeError('Expected subTopic to be a string')
    const key = concatPreservingHoles(prefix, [subTopic]) as readonly [...Prefix, SubTopic]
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

export function createQueryKeys<const Topic extends QueryKeyTopic>(
  topic: Topic,
): QueryKeyBuilder<readonly [Topic], 'preserve'>
export function createQueryKeys<
  const Topic extends QueryKeyTopic,
  const TOptions extends QueryKeyOptions<NormalizeIdsMode | undefined> | undefined,
>(
  topic: Topic,
  options: TOptions,
): QueryKeyBuilder<readonly [Topic], ExtractNormalizeIdsMode<TOptions>>
export function createQueryKeys<const Topic extends QueryKeyTopic, T>(
  topic: Topic,
  creator: QueryKeyCreator<readonly [Topic], T, 'preserve'>,
): T
export function createQueryKeys<
  const Topic extends QueryKeyTopic,
  T,
  const TOptions extends QueryKeyOptions<NormalizeIdsMode | undefined> | undefined,
>(
  topic: Topic,
  creator: QueryKeyCreator<readonly [Topic], T, ExtractNormalizeIdsMode<TOptions>>,
  options: TOptions,
): T
export function createQueryKeys<
  const Topic extends QueryKeyTopic,
  T,
  const TOptions extends QueryKeyOptions<NormalizeIdsMode | undefined> | undefined = undefined,
>(
  topic: Topic,
  creatorOrOptions?:
    | QueryKeyCreator<readonly [Topic], T, ExtractNormalizeIdsMode<TOptions>>
    | TOptions,
  options?: TOptions,
): T | QueryKeyBuilder<readonly [Topic], ExtractNormalizeIdsMode<TOptions>> {
  if (typeof topic !== 'string') throw new TypeError('Expected topic to be a string')
  const config = (
    typeof creatorOrOptions === 'function' ? options : creatorOrOptions
  ) as QueryKeyOptions<NormalizeIdsMode | undefined> | undefined
  const mode = (config?.normalizeIds ?? 'preserve') as ExtractNormalizeIdsMode<TOptions>
  const builder = build(
    Object.freeze([topic] as const),
    mode,
    config?.canonicalize ?? true,
  )
  return typeof creatorOrOptions === 'function' ? creatorOrOptions(builder) : builder
}

export function mergeQueryKeys<const T extends Record<string, unknown>>(keys: T): Readonly<T> {
  if (keys === null || typeof keys !== 'object' || Array.isArray(keys)) {
    throw new TypeError('Expected keys to be an object')
  }
  return Object.freeze({ ...keys })
}
