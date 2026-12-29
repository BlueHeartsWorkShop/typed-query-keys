export type ParamType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'string?'
  | 'number?'
  | 'boolean?'
  | 'unknown'

export interface QueryKeyEntrySpec {
  params?: Record<string, ParamType>
  filters?: Record<string, ParamType>
  static?: readonly (string | number | boolean)[]
}

export interface QueryNamespaceSpec {
  topic?: string
  normalizeIds?: 'preserve' | 'string'
  canonicalize?: boolean
  keys?: Record<string, QueryKeyEntrySpec>
  scopes?: Record<string, QueryNamespaceSpec>
}

export interface QueryKeysSpec {
  version?: 1
  defaults?: {
    normalizeIds?: 'preserve' | 'string'
    canonicalize?: boolean
  }
  namespaces: Record<string, QueryNamespaceSpec>
}

export interface SpecValidationIssue {
  readonly path: string
  readonly code: string
  readonly message: string
}

export class QueryKeysSpecError extends Error {
  readonly issues: readonly SpecValidationIssue[]

  constructor(issues: readonly SpecValidationIssue[], message?: string) {
    super(
      message ??
        `Invalid query keys spec:\n${issues.map((issue) => `- ${issue.path}: ${issue.message}`).join('\n')}`,
    )
    this.name = 'QueryKeysSpecError'
    this.issues = Object.freeze([...issues])
  }
}
