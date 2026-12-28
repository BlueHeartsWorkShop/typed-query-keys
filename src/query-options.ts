import { canonicalizeKey, isPlainArray } from './canonicalize'
import type {
  QueryAbortSignal,
  QueryFnContext,
  QueryKey,
} from './types'

type ReadonlyQueryKey<TKey extends QueryKey> = TKey extends unknown[] ? readonly [...TKey] : TKey

type InlineQueryFn<TKey extends QueryKey> = (
  context: QueryFnContext<NoInfer<ReadonlyQueryKey<TKey>>>,
) => unknown

type IsValidReusableQueryFnMember<TFn, TKey extends QueryKey> =
  TFn extends symbol | undefined
    ? true
    : TFn extends (context: infer TContext) => unknown
      ? TContext extends { readonly queryKey: infer TExpectedKey extends QueryKey }
        ? TKey extends TExpectedKey
          ? 'signal' extends keyof TContext
            ? TContext extends { readonly signal?: infer TSignal }
              ? QueryAbortSignal extends TSignal
                ? true
                : false
              : false
            : true
          : false
        : false
      : false

type ValidateReusableQueryFn<TQueryFn, TKey extends QueryKey> =
  false extends IsValidReusableQueryFnMember<TQueryFn, TKey>
    ? { readonly queryFn: never }
    : unknown

// Preserve the queryFn type from TOptions, making it readonly and keeping
// whether it's required or optional based on the original shape.
type PreserveQueryFn<TOptions> = TOptions extends unknown
  ? 'queryFn' extends keyof TOptions
    ? TOptions extends { queryFn: infer F }
      ? { readonly queryFn: F }
      : TOptions extends { queryFn?: infer F }
        ? { readonly queryFn?: F }
        : unknown
    : unknown
  : never

// Overload 1: inline callbacks (contextually typed), skipToken (unique symbol preserved),
// conditional callback | skipToken, or options without queryFn.
export function queryOptions<
  const TKey extends QueryKey,
  TOptions,
  const TQueryFn extends InlineQueryFn<TKey> | symbol | undefined =
    | InlineQueryFn<TKey>
    | symbol
    | undefined,
>(
  options: TOptions & {
    queryKey: TKey
    queryFn?: TQueryFn
  },
  config?: { canonicalize?: boolean | undefined },
): Omit<TOptions, 'queryKey' | 'queryFn'> & { readonly queryKey: ReadonlyQueryKey<TKey> } & PreserveQueryFn<TOptions>
// Overload 2: reusable fetchers (and unions of fetchers) declaring a wider queryKey and/or richer
// TanStack Query context (e.g. QueryFunctionContext with client and required meta), including
// conditional skipToken/undefined and optional queryFn?.
export function queryOptions<
  const TKey extends QueryKey,
  TOptions,
  const TQueryFn extends ((context: never) => unknown) | symbol | undefined =
    | ((context: never) => unknown)
    | symbol
    | undefined,
>(
  options: TOptions & {
    queryKey: TKey
    queryFn?: TQueryFn
  } & ValidateReusableQueryFn<TQueryFn, NoInfer<ReadonlyQueryKey<TKey>>>,
  config?: { canonicalize?: boolean | undefined },
): Omit<TOptions, 'queryKey' | 'queryFn'> & { readonly queryKey: ReadonlyQueryKey<TKey> } & PreserveQueryFn<TOptions>
export function queryOptions<const TKey extends QueryKey, TOptions extends { queryKey: TKey }>(
  options: TOptions,
  { canonicalize = true }: { canonicalize?: boolean | undefined } = {},
): Omit<TOptions, 'queryKey'> & { readonly queryKey: ReadonlyQueryKey<TKey> } {
  if (options === null || typeof options !== 'object') {
    throw new TypeError('Expected options to be an object')
  }
  if (canonicalize) {
    const { queryKey, ...rest } = options
    return {
      ...rest,
      queryKey: canonicalizeKey(queryKey),
    } as Omit<TOptions, 'queryKey'> & { readonly queryKey: ReadonlyQueryKey<TKey> }
  }
  if (!isPlainArray(options.queryKey)) throw new TypeError('Expected queryKey to be an array')
  return options as unknown as Omit<TOptions, 'queryKey'> & {
    readonly queryKey: ReadonlyQueryKey<TKey>
  }
}
