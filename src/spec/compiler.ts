import { createQueryKeys, mergeQueryKeys } from '../builder'
import type { NormalizeIdsMode, QueryKey, QueryKeyBuilder, QueryKeyPart } from '../types'
import type {
  QueryKeyEntrySpec,
  QueryKeysSpec,
  QueryNamespaceSpec,
} from './types'
import { validateQueryKeysSpec } from './validator'

interface ResolvedOptions {
  readonly normalizeIds: NormalizeIdsMode
  readonly canonicalize: boolean
}

function createBuilder(
  rootTopic: string,
  segments: readonly string[],
  options: ResolvedOptions,
): QueryKeyBuilder<QueryKey, NormalizeIdsMode> {
  const root = createQueryKeys(rootTopic, {
    normalizeIds: options.normalizeIds,
    canonicalize: options.canonicalize,
  })
  return (segments.length === 0 ? root : root.scope(...segments)) as unknown as QueryKeyBuilder<
    QueryKey,
    NormalizeIdsMode
  >
}

function compileEntry(
  entry: QueryKeyEntrySpec,
  builder: ReturnType<typeof createBuilder>,
  keyName: string,
): unknown {
  const keyBuilder = builder.nest(keyName)
  const baseParts = [...(entry.static ?? [])] as QueryKeyPart[]
  const hasParams = entry.params !== undefined
  const hasFilters = entry.filters !== undefined

  if (!hasParams && !hasFilters) return keyBuilder.make(baseParts)

  if (hasParams && hasFilters) {
    return (params: QueryKeyPart, filters?: QueryKeyPart) =>
      keyBuilder.make(
        filters === undefined ? [...baseParts, params] : [...baseParts, params, filters],
      )
  }
  if (hasParams) {
    return (params: QueryKeyPart) => keyBuilder.make([...baseParts, params])
  }
  return (filters?: QueryKeyPart) =>
    keyBuilder.make(filters === undefined ? baseParts : [...baseParts, filters])
}

function compileNamespace(
  namespace: QueryNamespaceSpec,
  pathSegments: readonly string[],
  rootTopic: string,
  options: ResolvedOptions,
): Readonly<Record<string, unknown>> {
  const resolved: ResolvedOptions = {
    normalizeIds: namespace.normalizeIds ?? options.normalizeIds,
    canonicalize: namespace.canonicalize ?? options.canonicalize,
  }
  const builder = createBuilder(rootTopic, pathSegments, resolved)
  const result: Record<string, unknown> = {}

  for (const keyName of Object.keys(namespace.keys ?? {})) {
    const entry = namespace.keys?.[keyName]
    if (entry !== undefined) result[keyName] = compileEntry(entry, builder, keyName)
  }
  for (const scopeName of Object.keys(namespace.scopes ?? {})) {
    const scope = namespace.scopes?.[scopeName]
    if (scope === undefined) continue
    const segment = scope.topic ?? scopeName
    result[scopeName] = compileNamespace(
      scope,
      [...pathSegments, segment],
      rootTopic,
      resolved,
    )
  }
  return mergeQueryKeys(result)
}

export function createQueryKeysFromSpec(spec: QueryKeysSpec | unknown): Readonly<Record<string, unknown>> {
  const validated = validateQueryKeysSpec(spec)
  const baseOptions: ResolvedOptions = {
    normalizeIds: validated.defaults?.normalizeIds ?? 'preserve',
    canonicalize: validated.defaults?.canonicalize ?? true,
  }
  const result: Record<string, unknown> = {}

  for (const name of Object.keys(validated.namespaces)) {
    const namespace = validated.namespaces[name]
    if (namespace === undefined) continue
    const topic = namespace.topic ?? name
    const resolved: ResolvedOptions = {
      normalizeIds: namespace.normalizeIds ?? baseOptions.normalizeIds,
      canonicalize: namespace.canonicalize ?? baseOptions.canonicalize,
    }
    const builder = createBuilder(topic, [], resolved)
    const entries: Record<string, unknown> = {}
    for (const keyName of Object.keys(namespace.keys ?? {})) {
      const entry = namespace.keys?.[keyName]
      if (entry !== undefined) entries[keyName] = compileEntry(entry, builder, keyName)
    }
    for (const scopeName of Object.keys(namespace.scopes ?? {})) {
      const scope = namespace.scopes?.[scopeName]
      if (scope === undefined) continue
      const segment = scope.topic ?? scopeName
      entries[scopeName] = compileNamespace(
        scope,
        [segment],
        topic,
        resolved,
      )
    }
    result[name] = mergeQueryKeys(entries)
  }
  return mergeQueryKeys(result)
}
