import type { ParamType, QueryKeyEntrySpec, QueryKeysSpec, QueryNamespaceSpec } from './types'
import { validateQueryKeysSpec } from './validator'

interface ResolvedOptions {
  readonly normalizeIds: 'preserve' | 'string'
  readonly canonicalize: boolean
}

const IDENTIFIER_PATTERN = /^[A-Za-z_$][A-Za-z0-9_$]*$/

function indent(level: number): string {
  return '  '.repeat(level)
}

function propertyName(name: string): string {
  return IDENTIFIER_PATTERN.test(name) ? name : JSON.stringify(name)
}

function baseType(paramType: ParamType): string {
  switch (paramType) {
    case 'string':
    case 'string?':
      return 'string'
    case 'number':
    case 'number?':
      return 'number'
    case 'boolean':
    case 'boolean?':
      return 'boolean'
    case 'unknown':
      return 'unknown'
  }
}

function isOptionalParam(paramType: ParamType): boolean {
  return paramType.endsWith('?')
}

function objectType(fields: Record<string, ParamType>): string {
  const entries = Object.entries(fields)
  if (entries.length === 0) return 'Record<string, never>'
  const members = entries.map(
    ([name, paramType]) =>
      `${propertyName(name)}${isOptionalParam(paramType) ? '?' : ''}: ${baseType(paramType)}`,
  )
  return `{ ${members.join('; ')} }`
}

function optionsLiteral(options: ResolvedOptions): string | undefined {
  const parts: string[] = []
  if (options.normalizeIds !== 'preserve') parts.push(`normalizeIds: ${JSON.stringify(options.normalizeIds)}`)
  if (options.canonicalize !== true) parts.push(`canonicalize: ${JSON.stringify(options.canonicalize)}`)
  return parts.length === 0 ? undefined : `{ ${parts.join(', ')} }`
}

function staticItems(entry: QueryKeyEntrySpec): string[] {
  return (entry.static ?? []).map((value) => JSON.stringify(value))
}

function makeCall(qVar: string, keyName: string, items: readonly string[]): string {
  return `${qVar}.nest(${JSON.stringify(keyName)}).make([${items.join(', ')}])`
}

function emitKey(
  entry: QueryKeyEntrySpec,
  keyName: string,
  qVar: string,
  level: number,
): string {
  const base = staticItems(entry)
  const hasParams = entry.params !== undefined
  const hasFilters = entry.filters !== undefined

  if (!hasParams && !hasFilters) {
    return makeCall(qVar, keyName, base)
  }

  if (hasParams && entry.params !== undefined) {
    const paramsType = objectType(entry.params)
    if (hasFilters && entry.filters !== undefined) {
      const filtersType = objectType(entry.filters)
      const inner = level + 1
      return [
        `(params: ${paramsType}, filters?: ${filtersType}) => {`,
        `${indent(inner)}const key = ${qVar}.nest(${JSON.stringify(keyName)})`,
        `${indent(inner)}return filters === undefined`,
        `${indent(inner + 1)}? key.make([${[...base, 'params'].join(', ')}])`,
        `${indent(inner + 1)}: key.make([${[...base, 'params', 'filters'].join(', ')}])`,
        `${indent(level)}}`,
      ].join('\n')
    }
    return `(params: ${paramsType}) => ${makeCall(qVar, keyName, [...base, 'params'])}`
  }

  const filtersType = entry.filters === undefined ? 'Record<string, never>' : objectType(entry.filters)
  const inner = level + 1
  return [
    `(filters?: ${filtersType}) => {`,
    `${indent(inner)}const key = ${qVar}.nest(${JSON.stringify(keyName)})`,
    `${indent(inner)}return filters === undefined`,
    `${indent(inner + 1)}? key.make([${base.join(', ')}])`,
    `${indent(inner + 1)}: key.make([${[...base, 'filters'].join(', ')}])`,
    `${indent(level)}}`,
  ].join('\n')
}

function emitObject(
  namespace: QueryNamespaceSpec,
  qVar: string,
  rootTopic: string,
  prefixSegments: readonly string[],
  currentOptions: ResolvedOptions,
  depth: number,
  level: number,
): string {
  const entries: string[] = []

  for (const keyName of Object.keys(namespace.keys ?? {})) {
    const entry = namespace.keys?.[keyName]
    if (entry === undefined) continue
    entries.push(
      `${indent(level + 1)}${propertyName(keyName)}: ${emitKey(entry, keyName, qVar, level + 1)},`,
    )
  }

  for (const scopeName of Object.keys(namespace.scopes ?? {})) {
    const scope = namespace.scopes?.[scopeName]
    if (scope === undefined) continue
    const segment = scope.topic ?? scopeName
    const childOptions: ResolvedOptions = {
      normalizeIds: scope.normalizeIds ?? currentOptions.normalizeIds,
      canonicalize: scope.canonicalize ?? currentOptions.canonicalize,
    }
    const childVar = `q${depth + 1}`
    const sameOptions =
      childOptions.normalizeIds === currentOptions.normalizeIds &&
      childOptions.canonicalize === currentOptions.canonicalize
    const childBody = emitObject(
      scope,
      childVar,
      rootTopic,
      [...prefixSegments, segment],
      childOptions,
      depth + 1,
      level + 1,
    )
    if (sameOptions) {
      entries.push(
        `${indent(level + 1)}${propertyName(scopeName)}: ${qVar}.nest(${JSON.stringify(segment)}, (${childVar}) => ${childBody}),`,
      )
    } else {
      const opt = optionsLiteral(childOptions)
      const segments = [...prefixSegments, segment].map((part) => JSON.stringify(part)).join(', ')
      const builderExpr = `createQueryKeys(${JSON.stringify(rootTopic)}${opt === undefined ? '' : `, ${opt}`}).scope(${segments})`
      entries.push(
        `${indent(level + 1)}${propertyName(scopeName)}: ((${childVar}) => ${childBody})(${builderExpr}),`,
      )
    }
  }

  if (entries.length === 0) return 'mergeQueryKeys({})'
  return ['mergeQueryKeys({', ...entries, `${indent(level)}})`, ''].slice(0, -1).join('\n')
}

export function generateQueryKeysCode(spec: QueryKeysSpec): string {
  const validated = validateQueryKeysSpec(spec)
  const defaults: ResolvedOptions = {
    normalizeIds: validated.defaults?.normalizeIds ?? 'preserve',
    canonicalize: validated.defaults?.canonicalize ?? true,
  }

  const namespaces: string[] = []
  for (const name of Object.keys(validated.namespaces)) {
    const namespace = validated.namespaces[name]
    if (namespace === undefined) continue
    const topic = namespace.topic ?? name
    const resolved: ResolvedOptions = {
      normalizeIds: namespace.normalizeIds ?? defaults.normalizeIds,
      canonicalize: namespace.canonicalize ?? defaults.canonicalize,
    }
    const body = emitObject(namespace, 'q0', topic, [], resolved, 0, 1)
    const opt = optionsLiteral(resolved)
    const call = `createQueryKeys(${JSON.stringify(topic)}, (q0) => ${body}${opt === undefined ? '' : `, ${opt}`})`
    namespaces.push(`${indent(1)}${propertyName(name)}: ${call},`)
  }

  const root =
    namespaces.length === 0
      ? 'export const queryKeys = mergeQueryKeys({})'
      : ['export const queryKeys = mergeQueryKeys({', ...namespaces, '})'].join('\n')

  return [
    '// Generated by typed-query-keys. Do not edit by hand.',
    "import { createQueryKeys, mergeQueryKeys } from 'typed-query-keys'",
    '',
    root,
    '',
  ].join('\n')
}
