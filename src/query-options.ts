import { canonicalizeKey } from './canonicalize'
import type { QueryFnContext, QueryKey } from './types'

type KeyedOptions<TKey extends QueryKey> = {
  queryKey: TKey
  // A consumer can supply a richer context because this helper only forwards the callback.
  queryFn?: { callback(context: QueryFnContext<NoInfer<TKey>>): unknown }['callback']
}

export function queryOptions<const TKey extends QueryKey, TOptions>(
  options: TOptions & KeyedOptions<TKey>,
  { canonicalize = true }: { canonicalize?: boolean } = {},
): TOptions & { queryKey: TKey } {
  return canonicalize
    ? { ...options, queryKey: canonicalizeKey(options.queryKey) }
    : options
}
