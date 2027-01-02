# Declarative YAML Spec

[한국어](./yaml-spec.ko.md)

`typed-query-keys` includes a zero-dependency YAML spec toolchain under `typed-query-keys/spec` and a `typed-query-keys` CLI. Define your query key namespaces, scopes, parameter types, and canonicalization defaults once in YAML, then validate, compile at runtime, or generate strictly typed TypeScript builders.

::: tip No external YAML parser needed
`parseQueryKeysYaml` is built in with zero runtime dependencies.
:::

## Quick example

```yaml
# yaml-language-server: $schema=https://blueheartsworkshop.github.io/typed-query-keys/schema/query-keys.schema.json
version: 1
defaults:
  normalizeIds: preserve
  canonicalize: true
namespaces:
  users:
    topic: users
    keys:
      all: {}
      list:
        filters:
          active: boolean?
          page: number?
      detail:
        params:
          id: number
    scopes:
      posts:
        keys:
          list:
            params:
              userId: number
            filters:
              published: boolean?
```

## CLI workflow

The package exposes the `typed-query-keys` binary:

```sh
# Validate a YAML spec file
npx typed-query-keys validate ./query-keys.yaml

# Generate TypeScript query key builders to stdout
npx typed-query-keys generate ./query-keys.yaml

# Write generated output to a file (-o, --output, or --output=<path>)
npx typed-query-keys generate ./query-keys.yaml -o ./src/query-keys.generated.ts
```

When validation fails, the CLI prints each issue to stderr and exits with code `1`.

## Programmatic API (`typed-query-keys/spec`)

All spec helpers are exported from the `typed-query-keys/spec` subpath:

```ts
import {
  QueryKeysSpecError,
  createQueryKeysFromSpec,
  generateQueryKeysCode,
  parseQueryKeysYaml,
  validateQueryKeysSpec,
} from 'typed-query-keys/spec'
```

### Parse and validate

`parseQueryKeysYaml(yaml: string): QueryKeysSpec` parses a YAML string and runs `validateQueryKeysSpec`. Both throw `QueryKeysSpecError` with a frozen `issues: readonly SpecValidationIssue[]` array (`{ path, code, message }`) on failure.

```ts
import { readFileSync } from 'node:fs'
import {
  QueryKeysSpecError,
  parseQueryKeysYaml,
  validateQueryKeysSpec,
} from 'typed-query-keys/spec'

try {
  const raw = readFileSync('./query-keys.yaml', 'utf8')
  const spec = parseQueryKeysYaml(raw)
  // If you already have an object (e.g. from JSON), validate it directly:
  const verified = validateQueryKeysSpec(spec)
  console.log(Object.keys(verified.namespaces))
} catch (error) {
  if (error instanceof QueryKeysSpecError) {
    for (const issue of error.issues) {
      console.error(`${issue.path}: [${issue.code}] ${issue.message}`)
    }
  }
}
```

### Compile at runtime

`createQueryKeysFromSpec(spec: QueryKeysSpec | unknown): Readonly<Record<string, unknown>>` validates `spec` and compiles namespaces, nested scopes, and key entries using `createQueryKeys` and `mergeQueryKeys`.

```ts
import { createQueryKeysFromSpec, parseQueryKeysYaml } from 'typed-query-keys/spec'

const spec = parseQueryKeysYaml(`
version: 1
namespaces:
  users:
    keys:
      detail:
        params:
          id: number
`)

const keys = createQueryKeysFromSpec(spec)
```

For full static TypeScript types on the resulting key builders, prefer `generateQueryKeysCode` or the CLI `generate` command.

### Generate TypeScript code

`generateQueryKeysCode(spec: QueryKeysSpec): string` validates the spec and returns a TypeScript module exporting `queryKeys`:

```ts
import { generateQueryKeysCode, parseQueryKeysYaml } from 'typed-query-keys/spec'

const spec = parseQueryKeysYaml(yamlSource)
const tsCode = generateQueryKeysCode(spec)
```

The generated module imports `{ createQueryKeys, mergeQueryKeys } from 'typed-query-keys'` and exports `queryKeys` with exact TypeScript parameter and optional filter signatures.

- Keys with neither `params` nor `filters` emit a readonly tuple via `.make([...static])`.
- Keys with `params` only emit `(params: { ... }) => ...`.
- Keys with `filters` only emit `(filters?: { ... }) => ...`.
- Keys with both emit `(params: { ... }, filters?: { ... }) => ...`.

## Schema reference

The JSON Schema is published with the package at `schema/query-keys.schema.json`:

- `$id`: `https://blueheartsworkshop.github.io/typed-query-keys/schema/query-keys.schema.json`
- Draft: JSON Schema `2020-12`
- `additionalProperties: false`

### Top-level fields

| Field | Required | Type | Description |
| --- | --- | --- | --- |
| `namespaces` | Yes | `Record<string, QueryNamespaceSpec>` | Named query key namespaces (keys must match `^[A-Za-z_$][A-Za-z0-9_$]*$`). |
| `version` | No | `1` | Spec format version. |
| `defaults` | No | `{ normalizeIds?, canonicalize? }` | Default options inherited by all namespaces. |

### Defaults and namespace options

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `topic` | `string` (minLength 1) | namespace/scope key | Overrides the key segment used for this namespace or scope. |
| `normalizeIds` | `'preserve' \| 'string'` | `'preserve'` | Controls ID normalization. |
| `canonicalize` | `boolean` | `true` | Enables deterministic plain-object copying. |
| `keys` | `Record<string, QueryKeyEntrySpec>` | — | Key entries in this namespace or scope. |
| `scopes` | `Record<string, QueryNamespaceSpec>` | — | Nested child scopes (recursive). |

### Key entry (`QueryKeyEntrySpec`)

| Field | Type | Description |
| --- | --- | --- |
| `params` | `Record<string, ParamType>` | Required first object argument fields. |
| `filters` | `Record<string, ParamType>` | Optional filter object argument fields. |
| `static` | `readonly (string \| number \| boolean)[]` | Static segments prepended before `params`/`filters`. |

### Parameter types (`ParamType`)

`'string'`, `'number'`, `'boolean'`, `'string?'`, `'number?'`, `'boolean?'`, `'unknown'`

### Security and parser limits

- Prototype pollution protection rejects `__proto__`, `constructor`, and `prototype` keys in both the YAML parser and validator.
- Nesting depth is limited to `16`.
- Tab indentation is rejected by the YAML parser.
- Block scalars, anchors, aliases, tags, and nested lists on one line (`- - a`) are rejected. Quote a string that starts with `|`, `>`, `&`, `*`, or `!`, and a key that starts with `&`, `*`, or `!`.

[Guide](./guide.md) · [TanStack Query v5](./tanstack-query.md) · [API reference](./api.md)
