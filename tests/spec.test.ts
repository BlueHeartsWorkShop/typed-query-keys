import { describe, expect, it } from 'vitest'
import {
  QueryKeysSpecError,
  createQueryKeysFromSpec,
  generateQueryKeysCode,
  parseQueryKeysYaml,
  validateQueryKeysSpec,
} from '../src/spec'
import type { QueryKeysSpec } from '../src/spec'

function captureIssues(input: unknown): readonly { code: string; path: string }[] {
  try {
    validateQueryKeysSpec(input)
  } catch (error) {
    expect(error).toBeInstanceOf(QueryKeysSpecError)
    return (error as QueryKeysSpecError).issues
  }
  throw new Error('Expected validateQueryKeysSpec to throw')
}

describe('parseQueryKeysYaml', () => {
  it('parses comments, nested maps, lists, scalars, and inline collections', () => {
    const spec = parseQueryKeysYaml(`
# Declarative query keys
version: 1
defaults:
  normalizeIds: string # normalize numeric ids
  canonicalize: false
namespaces:
  users:
    topic: users
    keys:
      list:
        static: [active, 1, true]
        filters:
          q: string?
          page: number
      detail:
        params: { id: number }
      flags:
        static:
          - alpha
          - 2
          - false
    scopes:
      admin:
        keys:
          audit:
            static: ['admin-log']
`)

    expect(spec.version).toBe(1)
    expect(spec.defaults).toEqual({ normalizeIds: 'string', canonicalize: false })
    expect(spec.namespaces.users?.keys?.list).toEqual({
      static: ['active', 1, true],
      filters: { q: 'string?', page: 'number' },
    })
    expect(spec.namespaces.users?.keys?.detail?.params).toEqual({ id: 'number' })
    expect(spec.namespaces.users?.keys?.flags?.static).toEqual(['alpha', 2, false])
    expect(spec.namespaces.users?.scopes?.admin?.keys?.audit?.static).toEqual(['admin-log'])
  })

  it('rejects syntax errors with a QueryKeysSpecError', () => {
    expect(() => parseQueryKeysYaml('namespaces: [unterminated')).toThrow(QueryKeysSpecError)
    expect(() => parseQueryKeysYaml('namespaces:\n\tusers: {}')).toThrow(QueryKeysSpecError)
  })

  it('rejects prototype pollution keys in block and inline YAML', () => {
    expect(() => parseQueryKeysYaml('__proto__:\n  polluted: true')).toThrow(QueryKeysSpecError)
    expect(() => parseQueryKeysYaml('namespaces:\n  users:\n    keys: {constructor: {}}')).toThrow(
      QueryKeysSpecError,
    )
  })

  it('enforces the nesting depth limit', () => {
    let yaml = 'namespaces:\n'
    let indent = '  '
    for (let depth = 0; depth < 20; depth += 1) {
      yaml += `${indent}scope${depth}:\n`
      indent += '  '
    }
    yaml += `${indent}keys: {}\n`
    expect(() => parseQueryKeysYaml(yaml)).toThrow(QueryKeysSpecError)
  })
})

describe('validateQueryKeysSpec', () => {
  it('accepts a minimal valid spec', () => {
    const spec = validateQueryKeysSpec({
      namespaces: {
        users: {
          keys: {
            list: {},
          },
        },
      },
    })
    expect(spec).toEqual({ namespaces: { users: { keys: { list: {} } } } })
  })

  it('rejects non-object inputs and unknown keys', () => {
    expect(captureIssues(null)[0]?.code).toBe('expected_object')
    expect(captureIssues({ namespaces: {}, extra: true })[0]?.code).toBe('unknown_key')
    expect(
      captureIssues({ namespaces: { users: { keys: { list: { unknown: true } } } } })[0]?.code,
    ).toBe('unknown_key')
  })

  it('validates normalizeIds, ParamType, and identifier names', () => {
    expect(captureIssues({ namespaces: { 'bad-name': {} } })[0]?.code).toBe('invalid_name')
    const issues = captureIssues({
      defaults: { normalizeIds: 'coerce' },
      namespaces: {
        users: {
          keys: {
            detail: { params: { id: 'uuid' } },
          },
        },
      },
    })
    expect(issues.map((issue) => issue.code)).toContain('invalid_normalize_ids')
    expect(issues.map((issue) => issue.code)).toContain('invalid_param_type')
  })

  it('rejects prototype pollution keys everywhere', () => {
    const polluted = JSON.parse(
      '{"namespaces":{"users":{"keys":{"list":{"params":{"__proto__":"string"}}}}}}',
    )
    expect(captureIssues(polluted).map((issue) => issue.code)).toContain('prototype_pollution')
  })

  it('enforces the recursion depth limit', () => {
    let current: Record<string, unknown> = { keys: {} }
    for (let depth = 0; depth < 18; depth += 1) {
      current = { scopes: { [`s${depth}`]: current } }
    }
    const issues = captureIssues({ namespaces: { root: current } })
    expect(issues.map((issue) => issue.code)).toContain('max_depth')
  })
})

const sampleSpec: QueryKeysSpec = {
  version: 1,
  defaults: { normalizeIds: 'string' },
  namespaces: {
    users: {
      keys: {
        list: {
          static: ['active'],
          filters: { q: 'string?', page: 'number?' },
        },
        detail: {
          params: { id: 'number' },
          static: ['v1'],
        },
        health: {},
      },
      scopes: {
        admin: {
          keys: {
            audit: { static: ['audit'] },
          },
        },
      },
    },
  },
}

describe('createQueryKeysFromSpec', () => {
  it('builds a frozen runtime query key tree', () => {
    const keys = createQueryKeysFromSpec(sampleSpec)
    const users = keys.users as Record<string, unknown>

    expect(keys.users).toBeDefined()
    expect(Object.isFrozen(keys)).toBe(true)
    expect(users.health).toEqual(['users', 'health'])
    expect(Object.isFrozen(users.health)).toBe(true)

    const list = users.list as (filters?: Record<string, unknown>) => readonly unknown[]
    expect(list()).toEqual(['users', 'list', 'active'])
    expect(list({ q: 'hello', page: 2 })).toEqual([
      'users',
      'list',
      'active',
      { page: 2, q: 'hello' },
    ])

    const detail = users.detail as (params: Record<string, unknown>) => readonly unknown[]
    expect(detail({ id: 42 })).toEqual(['users', 'detail', 'v1', { id: 42 }])

    const admin = users.admin as Record<string, unknown>
    expect(admin.audit).toEqual(['users', 'admin', 'audit', 'audit'])
  })

  it('applies namespace overrides and rejects invalid specs', () => {
    const keys = createQueryKeysFromSpec({
      defaults: { normalizeIds: 'string' },
      namespaces: {
        raw: {
          normalizeIds: 'preserve',
          keys: { item: { params: { id: 'number' } } },
        },
      },
    })
    const raw = keys.raw as Record<string, unknown>
    const item = raw.item as (params: Record<string, unknown>) => readonly unknown[]
    expect(item({ id: 7 })).toEqual(['raw', 'item', { id: 7 }])
    expect(() => createQueryKeysFromSpec({ namespaces: { bad: { unknown: true } } })).toThrow(
      QueryKeysSpecError,
    )
  })
})

describe('generateQueryKeysCode', () => {
  it('emits strictly typed TypeScript using the public builder API', () => {
    const code = generateQueryKeysCode(sampleSpec)
    expect(code).toContain("import { createQueryKeys, mergeQueryKeys } from 'typed-query-keys'")
    expect(code).toContain("createQueryKeys(\"users\"")
    expect(code).toContain("normalizeIds: \"string\"")
    expect(code).toContain('list: (filters?: { q?: string; page?: number }) => {')
    expect(code).toContain('detail: (params: { id: number }) => q0.nest("detail").make(["v1", params])')
    expect(code).toContain('admin: q0.nest("admin", (q1) => mergeQueryKeys({')
    expect(code).toContain('audit: q1.nest("audit").make(["audit"])')
  })

  it('omits default options and supports topic overrides', () => {
    const code = generateQueryKeysCode({
      namespaces: {
        users: {
          topic: 'people',
          keys: { all: {} },
        },
      },
    })
    expect(code).not.toContain('normalizeIds')
    expect(code).toContain('createQueryKeys("people", (q0) =>')
    expect(code).toContain('all: q0.nest("all").make([])')
  })
})

describe('parseQueryKeysYaml edge syntax', () => {
  it('keeps comments out of plain values that contain a quote', () => {
    const spec = parseQueryKeysYaml("namespaces:\n  todos:\n    topic: Bob's # note\n")
    expect(spec.namespaces.todos?.topic).toBe("Bob's")
  })

  it('accepts a list at the same indentation as its key', () => {
    const spec = parseQueryKeysYaml(
      'namespaces:\n  todos:\n    keys:\n      all:\n        static:\n        - a\n        - b\n',
    )
    expect(spec.namespaces.todos?.keys?.all?.static).toEqual(['a', 'b'])
  })

  it.each(['*x', '&x abc', '!!str a', '|', '>'])('rejects unsupported syntax %s', (value) => {
    expect(() => parseQueryKeysYaml(`namespaces:\n  todos:\n    topic: ${value}\n`)).toThrow(
      'not supported',
    )
  })

  it.each(['&a id', '*id', '!!str id'])('rejects unsupported key %s', (key) => {
    const head = 'namespaces:\n  u:\n    keys:\n      all:\n'
    expect(() => parseQueryKeysYaml(`${head}        params:\n          ${key}: number\n`)).toThrow('not supported')
    expect(() => parseQueryKeysYaml(`${head}        params: {${key}: number}\n`)).toThrow('not supported')
  })

  it('rejects a nested list written on one line', () => {
    expect(() =>
      parseQueryKeysYaml('namespaces:\n  u:\n    keys:\n      all:\n        static:\n        - - a\n'),
    ).toThrow('not supported')
  })

  it('keeps quoted hashes in values, list items, and flow collections', () => {
    const spec = parseQueryKeysYaml(
      'namespaces:\n  a:\n    topic: \'v # w\' # c\n    keys:\n      all:\n        static:\n        - \'x # y\'\n      one: {static: [\'r # s\', "t, # u"]}\n',
    )
    expect(spec.namespaces.a?.topic).toBe('v # w')
    expect(spec.namespaces.a?.keys?.all?.static).toEqual(['x # y'])
    expect(spec.namespaces.a?.keys?.one?.static).toEqual(['r # s', 't, # u'])
  })

  it.each([
    ["Hello: it's 'x # c", "Hello: it's 'x"],
    ["a[ 'b # c", "a[ 'b"],
    ['say "hi # there"', 'say "hi'],
    ['a, b', 'a, b'],
    ['x [y], {z}', 'x [y], {z}'],
  ])('reads the plain value %s', (raw, expected) => {
    expect(parseQueryKeysYaml(`namespaces:\n  a:\n    topic: ${raw}\n`).namespaces.a?.topic).toBe(expected)
  })

  it('accepts a single document with markers', () => {
    expect(parseQueryKeysYaml('\uFEFF---\nnamespaces:\n  a:\n    topic: x\n...\n').namespaces.a?.topic).toBe('x')
  })

  it.each(['namespaces: {}\n---\n', '---\n---\n', '---\n...\n', '...\n', '...\n---\n', '---\n# note\n---\n'])('rejects content after %j', (head) => {
    expect(() => parseQueryKeysYaml(`${head}namespaces: {}\n`)).toThrow('Multiple YAML documents')
  })

  it('rejects an indented document marker', () => {
    for (const marker of ['---', '...']) {
      expect(() => parseQueryKeysYaml(`namespaces: {}\n  ${marker}\n`)).toThrow('Line 2: Unexpected indentation')
    }
  })
})
