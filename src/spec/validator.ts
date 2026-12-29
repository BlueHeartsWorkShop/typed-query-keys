import { isPlainObject } from '../canonicalize'
import { QueryKeysSpecError } from './types'
import type {
  ParamType,
  QueryKeyEntrySpec,
  QueryKeysSpec,
  QueryNamespaceSpec,
  SpecValidationIssue,
} from './types'

const MAX_DEPTH = 16

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype'])
const IDENTIFIER_PATTERN = /^[A-Za-z_$][A-Za-z0-9_$]*$/
const PARAM_TYPES: ReadonlySet<string> = new Set([
  'string',
  'number',
  'boolean',
  'string?',
  'number?',
  'boolean?',
  'unknown',
])

const ROOT_KEYS: ReadonlySet<string> = new Set(['version', 'defaults', 'namespaces'])
const DEFAULTS_KEYS: ReadonlySet<string> = new Set(['normalizeIds', 'canonicalize'])
const NAMESPACE_KEYS: ReadonlySet<string> = new Set([
  'topic',
  'normalizeIds',
  'canonicalize',
  'keys',
  'scopes',
])
const ENTRY_KEYS: ReadonlySet<string> = new Set(['params', 'filters', 'static'])

interface ValidationContext {
  readonly issues: SpecValidationIssue[]
  add(path: string, code: string, message: string): void
}

function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key)
}

function isIdentifier(value: string): boolean {
  return IDENTIFIER_PATTERN.test(value)
}

function validateNormalizeIds(
  value: unknown,
  path: string,
  ctx: ValidationContext,
): 'preserve' | 'string' | undefined {
  if (value === 'preserve' || value === 'string') return value
  ctx.add(path, 'invalid_normalize_ids', `Expected "preserve" or "string"`)
  return undefined
}

function validateBoolean(
  value: unknown,
  path: string,
  ctx: ValidationContext,
): boolean | undefined {
  if (typeof value === 'boolean') return value
  ctx.add(path, 'invalid_boolean', 'Expected a boolean')
  return undefined
}

function validateOptions(
  input: Record<string, unknown>,
  path: string,
  allowed: ReadonlySet<string>,
  ctx: ValidationContext,
  result: { normalizeIds?: 'preserve' | 'string'; canonicalize?: boolean },
): void {
  for (const key of Object.keys(input)) {
    if (isForbiddenKey(key)) {
      ctx.add(`${path}.${key}`, 'prototype_pollution', `Forbidden key "${key}"`)
      continue
    }
    if (!allowed.has(key)) {
      ctx.add(`${path}.${key}`, 'unknown_key', `Unknown key "${key}"`)
      continue
    }
    const value = input[key]
    if (key === 'normalizeIds') {
      const normalizeIds = validateNormalizeIds(value, `${path}.${key}`, ctx)
      if (normalizeIds !== undefined) result.normalizeIds = normalizeIds
    } else if (key === 'canonicalize') {
      const canonicalize = validateBoolean(value, `${path}.${key}`, ctx)
      if (canonicalize !== undefined) result.canonicalize = canonicalize
    }
  }
}

function validateParamRecord(
  value: unknown,
  path: string,
  ctx: ValidationContext,
): Record<string, ParamType> | undefined {
  if (!isPlainObject(value)) {
    ctx.add(path, 'expected_object', 'Expected an object')
    return undefined
  }
  const result: Record<string, ParamType> = {}
  let valid = true
  for (const key of Object.keys(value)) {
    const keyPath = `${path}.${key}`
    if (isForbiddenKey(key)) {
      ctx.add(keyPath, 'prototype_pollution', `Forbidden key "${key}"`)
      valid = false
      continue
    }
    if (key.length === 0) {
      ctx.add(keyPath, 'invalid_name', 'Expected a non-empty name')
      valid = false
      continue
    }
    const paramType = value[key]
    if (typeof paramType !== 'string' || !PARAM_TYPES.has(paramType)) {
      ctx.add(
        keyPath,
        'invalid_param_type',
        `Invalid ParamType. Expected one of ${[...PARAM_TYPES].join(', ')}`,
      )
      valid = false
      continue
    }
    result[key] = paramType as ParamType
  }
  return valid ? result : undefined
}

function validateEntry(
  value: unknown,
  path: string,
  ctx: ValidationContext,
): QueryKeyEntrySpec | undefined {
  if (!isPlainObject(value)) {
    ctx.add(path, 'expected_object', 'Expected a query key entry object')
    return undefined
  }
  const result: QueryKeyEntrySpec = {}
  for (const key of Object.keys(value)) {
    const keyPath = `${path}.${key}`
    if (isForbiddenKey(key)) {
      ctx.add(keyPath, 'prototype_pollution', `Forbidden key "${key}"`)
      continue
    }
    if (!ENTRY_KEYS.has(key)) {
      ctx.add(keyPath, 'unknown_key', `Unknown key "${key}"`)
      continue
    }
    const entryValue = value[key]
    if (key === 'params' || key === 'filters') {
      const params = validateParamRecord(entryValue, keyPath, ctx)
      if (params !== undefined) result[key] = params
    } else if (key === 'static') {
      if (!Array.isArray(entryValue)) {
        ctx.add(keyPath, 'expected_array', 'Expected an array')
        continue
      }
      const items: (string | number | boolean)[] = []
      let valid = true
      for (let index = 0; index < entryValue.length; index += 1) {
        const item = entryValue[index]
        const itemPath = `${keyPath}.${index}`
        if (typeof item === 'string' || typeof item === 'boolean') {
          items.push(item)
        } else if (typeof item === 'number') {
          if (!Number.isFinite(item)) {
            ctx.add(itemPath, 'invalid_static_value', 'Expected a finite number')
            valid = false
            continue
          }
          items.push(item)
        } else {
          ctx.add(
            itemPath,
            'invalid_static_value',
            'Expected a string, finite number, or boolean',
          )
          valid = false
        }
      }
      if (valid) result.static = Object.freeze(items)
    }
  }
  return result
}

function validateNamespace(
  value: unknown,
  path: string,
  depth: number,
  ctx: ValidationContext,
): QueryNamespaceSpec | undefined {
  if (depth > MAX_DEPTH) {
    ctx.add(path, 'max_depth', `Maximum nesting depth of ${MAX_DEPTH} exceeded`)
    return undefined
  }
  if (!isPlainObject(value)) {
    ctx.add(path, 'expected_object', 'Expected a namespace object')
    return undefined
  }
  const result: QueryNamespaceSpec = {}
  const seenNames = new Set<string>()
  for (const key of Object.keys(value)) {
    const keyPath = `${path}.${key}`
    if (isForbiddenKey(key)) {
      ctx.add(keyPath, 'prototype_pollution', `Forbidden key "${key}"`)
      continue
    }
    if (!NAMESPACE_KEYS.has(key)) {
      ctx.add(keyPath, 'unknown_key', `Unknown key "${key}"`)
      continue
    }
    const namespaceValue = value[key]
    if (key === 'topic') {
      if (typeof namespaceValue !== 'string' || namespaceValue.length === 0) {
        ctx.add(keyPath, 'invalid_topic', 'Expected a non-empty topic string')
      } else {
        result.topic = namespaceValue
      }
    } else if (key === 'normalizeIds') {
      const normalizeIds = validateNormalizeIds(namespaceValue, keyPath, ctx)
      if (normalizeIds !== undefined) result.normalizeIds = normalizeIds
    } else if (key === 'canonicalize') {
      const canonicalize = validateBoolean(namespaceValue, keyPath, ctx)
      if (canonicalize !== undefined) result.canonicalize = canonicalize
    } else if (key === 'keys') {
      if (!isPlainObject(namespaceValue)) {
        ctx.add(keyPath, 'expected_object', 'Expected an object of key entries')
        continue
      }
      const keys: Record<string, QueryKeyEntrySpec> = {}
      for (const keyName of Object.keys(namespaceValue)) {
        const keyNamePath = `${keyPath}.${keyName}`
        if (isForbiddenKey(keyName)) {
          ctx.add(keyNamePath, 'prototype_pollution', `Forbidden key "${keyName}"`)
          continue
        }
        if (!isIdentifier(keyName)) {
          ctx.add(keyNamePath, 'invalid_name', `Invalid query key name "${keyName}"`)
          continue
        }
        if (seenNames.has(keyName)) {
          ctx.add(keyNamePath, 'duplicate_name', `Duplicate namespace entry "${keyName}"`)
          continue
        }
        seenNames.add(keyName)
        const entry = validateEntry(namespaceValue[keyName], keyNamePath, ctx)
        if (entry !== undefined) keys[keyName] = entry
      }
      result.keys = keys
    } else if (key === 'scopes') {
      if (!isPlainObject(namespaceValue)) {
        ctx.add(keyPath, 'expected_object', 'Expected an object of scopes')
        continue
      }
      const scopes: Record<string, QueryNamespaceSpec> = {}
      for (const scopeName of Object.keys(namespaceValue)) {
        const scopeNamePath = `${keyPath}.${scopeName}`
        if (isForbiddenKey(scopeName)) {
          ctx.add(scopeNamePath, 'prototype_pollution', `Forbidden key "${scopeName}"`)
          continue
        }
        if (!isIdentifier(scopeName)) {
          ctx.add(scopeNamePath, 'invalid_name', `Invalid scope name "${scopeName}"`)
          continue
        }
        if (seenNames.has(scopeName)) {
          ctx.add(scopeNamePath, 'duplicate_name', `Duplicate namespace entry "${scopeName}"`)
          continue
        }
        seenNames.add(scopeName)
        const scope = validateNamespace(namespaceValue[scopeName], scopeNamePath, depth + 1, ctx)
        if (scope !== undefined) scopes[scopeName] = scope
      }
      result.scopes = scopes
    }
  }
  return result
}

export function validateQueryKeysSpec(input: unknown): QueryKeysSpec {
  const issues: SpecValidationIssue[] = []
  const ctx: ValidationContext = {
    issues,
    add(path, code, message) {
      issues.push({ path, code, message })
    },
  }

  if (!isPlainObject(input)) {
    throw new QueryKeysSpecError([
      { path: '$', code: 'expected_object', message: 'Expected a QueryKeysSpec object' },
    ])
  }

  const result: QueryKeysSpec = { namespaces: {} }

  for (const key of Object.keys(input)) {
    if (isForbiddenKey(key)) {
      ctx.add(`$.${key}`, 'prototype_pollution', `Forbidden key "${key}"`)
      continue
    }
    if (!ROOT_KEYS.has(key)) {
      ctx.add(`$.${key}`, 'unknown_key', `Unknown key "${key}"`)
    }
  }

  if (Object.hasOwn(input, 'version')) {
    if (input.version !== 1) {
      ctx.add('$.version', 'invalid_version', 'Expected version 1')
    } else {
      result.version = 1
    }
  }

  if (Object.hasOwn(input, 'defaults')) {
    const defaults = input.defaults
    if (!isPlainObject(defaults)) {
      ctx.add('$.defaults', 'expected_object', 'Expected a defaults object')
    } else {
      const validated: { normalizeIds?: 'preserve' | 'string'; canonicalize?: boolean } = {}
      validateOptions(defaults, '$.defaults', DEFAULTS_KEYS, ctx, validated)
      result.defaults = validated
    }
  }

  if (!Object.hasOwn(input, 'namespaces')) {
    ctx.add('$.namespaces', 'missing_namespaces', 'Missing required "namespaces" object')
  } else if (!isPlainObject(input.namespaces)) {
    ctx.add('$.namespaces', 'expected_object', 'Expected a namespaces object')
  } else {
    const namespaces: Record<string, QueryNamespaceSpec> = {}
    for (const name of Object.keys(input.namespaces)) {
      const namespacePath = `$.namespaces.${name}`
      if (isForbiddenKey(name)) {
        ctx.add(namespacePath, 'prototype_pollution', `Forbidden key "${name}"`)
        continue
      }
      if (!isIdentifier(name)) {
        ctx.add(namespacePath, 'invalid_name', `Invalid namespace name "${name}"`)
        continue
      }
      const namespace = validateNamespace(input.namespaces[name], namespacePath, 0, ctx)
      if (namespace !== undefined) namespaces[name] = namespace
    }
    result.namespaces = namespaces
  }

  if (issues.length > 0) throw new QueryKeysSpecError(issues)
  return result
}
