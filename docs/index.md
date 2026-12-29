---
layout: home
title: typed-query-keys
description: Type-safe TypeScript builders for hierarchical query keys, canonicalization, and matching.
hero:
  name: typed-query-keys
  text: Type-safe query keys
  tagline: Build hierarchical keys and manage related cache entries with zero runtime dependencies.
  actions:
    - theme: brand
      text: Get started
      link: /guide
    - theme: alt
      text: YAML Spec
      link: /yaml-spec
    - theme: alt
      text: API
      link: /api
    - theme: alt
      text: GitHub
      link: https://github.com/BlueHeartsWorkShop/typed-query-keys
features:
  - title: Declarative YAML Spec
    details: Define namespaces, scopes, params, and filters once in YAML, then validate, compile, or generate typed builders with zero extra dependencies.
    link: /yaml-spec
  - title: Literal tuple inference
    details: Keep topics, IDs, and filters precisely typed as readonly tuples.
  - title: Hierarchical prefixes
    details: Compose scopes and nested topics, then use shared prefixes to invalidate related cache entries.
  - title: Canonicalization and matching
    details: Copy plain objects consistently and compare keys by prefix or exact match.
---

## Quick start

```sh
pnpm add typed-query-keys
```

```ts
import { createQueryKeys } from 'typed-query-keys'

const users = createQueryKeys('users')
const details = users.nest('detail')

details.one(42)                         // readonly ['users', 'detail', 42]
users.make(['list', { active: true }])  // readonly ['users', 'list', { readonly active: true }]
users.all                               // readonly ['users']
```

## Declarative YAML quick start

```yaml
version: 1
namespaces:
  users:
    keys:
      list:
        filters:
          active: boolean?
      detail:
        params:
          id: number
```

```sh
npx typed-query-keys validate ./query-keys.yaml
npx typed-query-keys generate ./query-keys.yaml -o ./src/query-keys.generated.ts
```

[YAML Spec guide](./yaml-spec.md) · [TanStack Query v5 integration](./tanstack-query.md) · [Canonicalization and matching](./canonicalization-and-matching.md)
