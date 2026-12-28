import { canonicalizeKey } from './canonicalize'
import type {
  QueryFnContext,
  QueryKey,
} from './types'

type KeyedOptions<TKey extends QueryKey> = {
  queryKey: TKey
  // The consumer can supply a richer context because this helper only forwards the callback.
  queryFn?: { callback(context: QueryFnContext<NoInfer<TKey>>): unknown }['callback']
}

export function queryOptions<const TKey extends QueryKey, TOptions>(
  options: TOptions & KeyedOptions<TKey>,
  { canonicalize = true }: { canonicalize?: boolean } = {},
): Omit<TOptions, 'queryKey'> & { readonly queryKey: TKey } {
  if (canonicalize) {
    return {
      ...options,
      queryKey: canonicalizeKey(options.queryKey),
    }
  }
  if (!Array.isArray(options.queryKey)) throw new TypeError('Expected queryKey to be an array')
  return options
}
