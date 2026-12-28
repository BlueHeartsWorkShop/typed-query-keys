# Comparison

[한국어](./comparison.ko.md)

These four approaches solve overlapping problems at different levels. `typed-query-keys` covers keys and matching. The query libraries also help you declare queries. Third-party features change between releases, so check each project's documentation before deciding.

## Feature table

| | `typed-query-keys` | Manual arrays | [`@lukemorales/query-key-factory`](https://github.com/lukemorales/query-key-factory) | [`react-query-kit`](https://github.com/liaoliao666/react-query-kit) |
| --- | --- | --- | --- | --- |
| Main focus | Key building and matching | Full control | Declarative key and query store | Reusable query and mutation hooks |
| Runtime dependencies | None | None | Check the package manifest | Check the package manifest; used with TanStack Query |
| Literal tuple types | Inferred by builders | With `as const` | Inferred from declarations | Keys built from a declared key and variables |
| Hierarchy | `nest`, `scope` | By convention | Nested and contextual queries | Router-style grouping |
| Canonicalized key copies | Built in, on by default | Write your own | Not a primary feature | Not a primary feature |
| Standalone prefix matcher | `matchesQueryKey` | Write your own | Relies on TanStack filters | Relies on TanStack filters |
| Options helper | `queryOptions`, no TanStack import | TanStack's `queryOptions` | Query definitions can include `queryFn` | `getOptions` on generated hooks |
| Generated hooks | No | No | No | Yes |

## Manual query key arrays

```ts
const userKeys = {
  all: ['users'] as const,
  detail: (id: number) => [...userKeys.all, 'detail', id] as const,
}
```

This needs no dependency and is often enough for a small application. TanStack Query already hashes plain object properties in a stable order and filters by prefix. The cost is that every factory repeats the spread and `as const`, and conventions such as ID types depend on review. `typed-query-keys` handles these with builders and `normalizeIds`, at the price of one more dependency and its API.

## `@lukemorales/query-key-factory`

This library declares a feature's keys, and optionally their query functions, as one object. It exposes prefixes for invalidation and can merge features into a store. It is a good fit if you want key and fetcher definitions colocated in a declarative shape and are happy to follow its generated structure.

`typed-query-keys` instead gives you small builders that return plain tuples. You choose the registry shape, and fetchers stay in your own options factories.

## `react-query-kit`

This library creates typed hooks from a query definition, with helpers for keys and options, plus mutations, infinite queries, and middleware. It is a good fit if you want to standardize how hooks are written.

`typed-query-keys` generates no hooks and has no mutation or infinite query helpers. You call TanStack Query directly.

## Where `typed-query-keys` fits

- **Zero runtime dependencies.** The package imports neither React nor TanStack Query.
- **Literal tuple inference.** Builders return readonly tuples without `as const` at each call site.
- **Hierarchy.** `nest` adds named levels and `scope` adds argument-based prefixes, both inheriting root options.
- **Deterministic canonicalization.** Arrays and plain objects are copied with ordered object keys. See [the exact rules](./canonicalization-and-matching.md).
- **Built-in matching.** `matchesQueryKey` supports prefix, exact, and partial object matching outside a query client.
- **Standalone `queryOptions`.** It produces options usable with TanStack Query v5. It does not add TanStack's data type tag, so see [which helper to use](./tanstack-query.md).

## Trade-offs

- The package is at an early version, and its API may still change.
- Fetchers, hooks, mutations, and pagination are up to you.
- Its matcher differs from TanStack's filters in some cases, such as nested arrays.
- Canonicalization adds a recursive copy each time a key is built. It does not make special values such as `Map` serializable.

[TanStack Query v5 integration](./tanstack-query.md) · [Guide](./guide.md)
