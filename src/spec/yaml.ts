import { QueryKeysSpecError } from './types'
import type { QueryKeysSpec } from './types'
import { validateQueryKeysSpec } from './validator'

const MAX_DEPTH = 16
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype'])
const NUMBER_PATTERN = /^[-+]?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][-+]?\d+)?$/

interface SourceLine {
  readonly indent: number
  readonly text: string
  readonly line: number
}

interface MappingEntry {
  readonly keyRaw: string
  readonly valueText: string
}

function yamlError(line: number, message: string): never {
  throw new QueryKeysSpecError([
    { path: '$', code: 'yaml_syntax', message: `Line ${line}: ${message}` },
  ])
}

function pollutionError(key: string, path: string): never {
  throw new QueryKeysSpecError([
    { path, code: 'prototype_pollution', message: `Forbidden key "${key}"` },
  ])
}

/**
 * A quote only opens a quoted scalar where a value or key can start.
 * Elsewhere it is part of a plain scalar, as in `Bob's room` or `Hello, 'twas`.
 * `[`, `{` and `,` only start a new value inside a flow collection.
 */
function opensQuote(input: string, index: number, inFlow: boolean): boolean {
  const before = input.slice(0, index).trimEnd()
  if (before === '') return true
  if (inFlow) return /[:[{,]$/.test(before)
  const node = input.slice(0, index).replace(/^\s*(?:-\s+)*/, '')
  if (node === '') return true
  if (!/:\s+$/.test(node)) return false
  const key = node.trimEnd().slice(0, -1)
  return /^["']/.test(key) || !/:\s/.test(key)
}

function stripComment(input: string): string {
  let quote: '"' | "'" | null = null
  let flow = 0
  for (let index = 0; index < input.length; index += 1) {
    const char = input.charAt(index)
    if (quote === '"') {
      if (char === '\\') {
        index += 1
      } else if (char === '"') {
        quote = null
      }
    } else if (quote === "'") {
      if (char === "'") {
        if (input.charAt(index + 1) === "'") index += 1
        else quote = null
      }
    } else if ((char === '"' || char === "'") && opensQuote(input, index, flow > 0)) {
      quote = char
    } else if ((char === '[' || char === '{') && opensQuote(input, index, flow > 0)) {
      // A bracket opens a flow collection only where a value can start.
      flow += 1
    } else if ((char === ']' || char === '}') && flow > 0) {
      flow -= 1
    } else if (char === '#' && (index === 0 || /\s/.test(input.charAt(index - 1)))) {
      return input.slice(0, index)
    }
  }
  return input
}

function findTopLevelColon(text: string): number {
  let quote: '"' | "'" | null = null
  let depth = 0
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quote === '"') {
      if (char === '\\') index += 1
      else if (char === '"') quote = null
    } else if (quote === "'") {
      if (char === "'") {
        if (text[index + 1] === "'") index += 1
        else quote = null
      }
    } else if ((char === '"' || char === "'") && opensQuote(text, index, depth > 0)) {
      quote = char
    } else if (char === '[' || char === '{') {
      depth += 1
    } else if (char === ']' || char === '}') {
      depth -= 1
    } else if (char === ':' && depth === 0) {
      return index
    }
  }
  return -1
}

function tryBlockMapping(text: string): MappingEntry | null {
  const colon = findTopLevelColon(text)
  if (colon <= 0) return null
  if (colon + 1 < text.length && !/\s/.test(text[colon + 1] ?? '')) return null
  const keyRaw = text.slice(0, colon).trim()
  if (keyRaw.length === 0) return null
  if (keyRaw[0] === '[' || keyRaw[0] === '{') return null
  return { keyRaw, valueText: text.slice(colon + 1).trim() }
}

function isSequenceStart(text: string): boolean {
  return text === '-' || text.startsWith('- ')
}

function parseSingleQuoted(text: string, start: number, line: number): { value: string; next: number } {
  let value = ''
  let index = start + 1
  while (index < text.length) {
    const char = text.charAt(index)
    if (char === "'") {
      if (text.charAt(index + 1) === "'") {
        value += "'"
        index += 2
        continue
      }
      return { value, next: index + 1 }
    }
    value += char
    index += 1
  }
  return yamlError(line, 'Unterminated single-quoted string')
}

function parseDoubleQuoted(text: string, start: number, line: number): { value: string; next: number } {
  let value = ''
  let index = start + 1
  while (index < text.length) {
    const char = text.charAt(index)
    if (char === '"') return { value, next: index + 1 }
    if (char === '\\') {
      const escape = text.charAt(index + 1)
      index += 2
      switch (escape) {
        case '"':
          value += '"'
          break
        case '\\':
          value += '\\'
          break
        case '/':
          value += '/'
          break
        case 'b':
          value += '\b'
          break
        case 'f':
          value += '\f'
          break
        case 'n':
          value += '\n'
          break
        case 'r':
          value += '\r'
          break
        case 't':
          value += '\t'
          break
        case 'u': {
          const hex = text.slice(index, index + 4)
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
            yamlError(line, 'Invalid unicode escape')
          }
          value += String.fromCharCode(Number.parseInt(hex, 16))
          index += 4
          break
        }
        default:
          yamlError(line, `Invalid escape sequence "\\${escape ?? ''}"`)
      }
      continue
    }
    value += char
    index += 1
  }
  return yamlError(line, 'Unterminated double-quoted string')
}

function convertPlainScalar(raw: string): unknown {
  const value = raw.trim()
  if (value === '' || value === 'null' || value === 'Null' || value === 'NULL' || value === '~') {
    return null
  }
  if (value === 'true' || value === 'True' || value === 'TRUE') return true
  if (value === 'false' || value === 'False' || value === 'FALSE') return false
  if (NUMBER_PATTERN.test(value)) {
    const numeric = Number(value)
    if (Number.isFinite(numeric)) return numeric
  }
  return value
}

class InlineParser {
  private index = 0
  private flow = 0

  constructor(
    private readonly text: string,
    private readonly line: number,
    private depth: number,
  ) {}

  parse(): unknown {
    const value = this.parseValue()
    this.skipSpaces()
    if (this.index < this.text.length) {
      yamlError(this.line, `Unexpected trailing characters "${this.text.slice(this.index)}"`)
    }
    return value
  }

  private skipSpaces(): void {
    while (this.index < this.text.length && /\s/.test(this.text[this.index] ?? '')) {
      this.index += 1
    }
  }

  private parseValue(): unknown {
    this.skipSpaces()
    if (this.index >= this.text.length) return null
    const char = this.text.charAt(this.index)
    if (char === '[') {
      this.depth += 1
      if (this.depth > MAX_DEPTH) {
        yamlError(this.line, `Maximum nesting depth of ${MAX_DEPTH} exceeded`)
      }
      const value = this.parseArray()
      this.flow -= 1
      this.depth -= 1
      return value
    }
    if (char === '{') {
      this.depth += 1
      if (this.depth > MAX_DEPTH) {
        yamlError(this.line, `Maximum nesting depth of ${MAX_DEPTH} exceeded`)
      }
      const value = this.parseObject()
      this.flow -= 1
      this.depth -= 1
      return value
    }
    if (char === '"') {
      const result = parseDoubleQuoted(this.text, this.index, this.line)
      this.index = result.next
      return result.value
    }
    if (char === "'") {
      const result = parseSingleQuoted(this.text, this.index, this.line)
      this.index = result.next
      return result.value
    }
    if (/[|>&*!]/.test(char)) {
      yamlError(
        this.line,
        'Block scalars, anchors, aliases, and tags are not supported; quote the value to use it as text',
      )
    }
    const start = this.index
    // Outside `[ ]` and `{ }`, commas and brackets are part of the plain value.
    if (this.flow === 0) this.index = this.text.length
    while (this.index < this.text.length) {
      const current = this.text.charAt(this.index)
      if (current === ',' || current === ']' || current === '}') break
      this.index += 1
    }
    return convertPlainScalar(this.text.slice(start, this.index))
  }

  private parseArray(): unknown[] {
    this.index += 1
    this.flow += 1
    const result: unknown[] = []
    this.skipSpaces()
    if (this.text.charAt(this.index) === ']') {
      this.index += 1
      return result
    }
    while (this.index < this.text.length) {
      result.push(this.parseValue())
      this.skipSpaces()
      const char = this.text.charAt(this.index)
      if (char === ',') {
        this.index += 1
        this.skipSpaces()
        if (this.text.charAt(this.index) === ']') {
          this.index += 1
          return result
        }
      } else if (char === ']') {
        this.index += 1
        return result
      } else {
        yamlError(this.line, 'Expected "," or "]" in inline array')
      }
    }
    return yamlError(this.line, 'Unterminated inline array')
  }

  private parseKey(line: number): string {
    this.skipSpaces()
    const char = this.text.charAt(this.index)
    if (char === '"') {
      const result = parseDoubleQuoted(this.text, this.index, this.line)
      this.index = result.next
      return result.value
    }
    if (char === "'") {
      const result = parseSingleQuoted(this.text, this.index, this.line)
      this.index = result.next
      return result.value
    }
    const start = this.index
    while (this.index < this.text.length && this.text.charAt(this.index) !== ':') {
      if (this.text.charAt(this.index) === ',' || this.text.charAt(this.index) === '}') {
        yamlError(line, 'Expected ":" after inline object key')
      }
      this.index += 1
    }
    const key = this.text.slice(start, this.index).trim()
    if (key.length === 0) yamlError(line, 'Expected an inline object key')
    return checkPlainKey(key, line)
  }

  private parseObject(): Record<string, unknown> {
    this.index += 1
    this.flow += 1
    const result = Object.create(null) as Record<string, unknown>
    this.skipSpaces()
    if (this.text.charAt(this.index) === '}') {
      this.index += 1
      return result
    }
    while (this.index < this.text.length) {
      const key = this.parseKey(this.line)
      if (FORBIDDEN_KEYS.has(key)) pollutionError(key, `$.${key}`)
      this.skipSpaces()
      if (this.text.charAt(this.index) !== ':') {
        yamlError(this.line, 'Expected ":" after inline object key')
      }
      this.index += 1
      this.skipSpaces()
      let value: unknown
      if (
        this.text.charAt(this.index) === ',' ||
        this.text.charAt(this.index) === '}' ||
        this.index >= this.text.length
      ) {
        value = null
      } else {
        value = this.parseValue()
      }
      if (Object.hasOwn(result, key)) yamlError(this.line, `Duplicate key "${key}"`)
      result[key] = value
      this.skipSpaces()
      const char = this.text.charAt(this.index)
      if (char === ',') {
        this.index += 1
        this.skipSpaces()
        if (this.text.charAt(this.index) === '}') {
          this.index += 1
          return result
        }
      } else if (char === '}') {
        this.index += 1
        return result
      } else {
        yamlError(this.line, 'Expected "," or "}" in inline object')
      }
    }
    return yamlError(this.line, 'Unterminated inline object')
  }
}

function parseInlineValue(text: string, line: number, depth: number): unknown {
  if (depth > MAX_DEPTH) yamlError(line, `Maximum nesting depth of ${MAX_DEPTH} exceeded`)
  return new InlineParser(text, line, depth).parse()
}

function checkPlainKey(key: string, line: number): string {
  if (/^[&*!]/.test(key)) {
    yamlError(line, 'Anchors, aliases, and tags are not supported; quote the key')
  }
  return key
}

function parseKeyToken(keyRaw: string, line: number): string {
  if (keyRaw.startsWith('"')) {
    const result = parseDoubleQuoted(keyRaw, 0, line)
    if (keyRaw.slice(result.next).trim().length > 0) yamlError(line, 'Invalid quoted key')
    return result.value
  }
  if (keyRaw.startsWith("'")) {
    const result = parseSingleQuoted(keyRaw, 0, line)
    if (keyRaw.slice(result.next).trim().length > 0) yamlError(line, 'Invalid quoted key')
    return result.value
  }
  return checkPlainKey(keyRaw, line)
}

class YamlParser {
  private index = 0

  constructor(private readonly lines: readonly SourceLine[]) {}

  parse(): unknown {
    const first = this.lines[0]
    if (first === undefined) return null
    const value = this.parseNode(first.indent, 0)
    if (this.index < this.lines.length) {
      const leftover = this.lines[this.index]
      if (leftover !== undefined) yamlError(leftover.line, 'Unexpected indentation')
    }
    return value
  }

  private peek(): SourceLine | undefined {
    return this.lines[this.index]
  }

  private parseNode(indent: number, depth: number): unknown {
    if (depth > MAX_DEPTH) {
      const line = this.peek()
      yamlError(line?.line ?? 0, `Maximum nesting depth of ${MAX_DEPTH} exceeded`)
    }
    const line = this.peek()
    if (line === undefined) return null
    if (line.indent !== indent) yamlError(line.line, 'Unexpected indentation')
    if (isSequenceStart(line.text)) return this.parseSequence(indent, depth)
    if (tryBlockMapping(line.text) !== null) return this.parseMapping(indent, depth)
    this.index += 1
    return parseInlineValue(line.text, line.line, depth + 1)
  }

  private parseMapping(
    indent: number,
    depth: number,
    initial?: { text: string; lineNo: number },
  ): Record<string, unknown> {
    if (depth > MAX_DEPTH) {
      const line = this.peek()
      yamlError(line?.line ?? initial?.lineNo ?? 0, `Maximum nesting depth of ${MAX_DEPTH} exceeded`)
    }
    const result = Object.create(null) as Record<string, unknown>
    let isInitial = initial !== undefined
    while (true) {
      let text: string
      let lineNo: number
      if (isInitial && initial !== undefined) {
        text = initial.text
        lineNo = initial.lineNo
        isInitial = false
      } else {
        const line = this.peek()
        if (line === undefined) break
        if (line.indent < indent) break
        if (line.indent > indent) yamlError(line.line, 'Unexpected indentation')
        if (isSequenceStart(line.text)) break
        text = line.text
        lineNo = line.line
        this.index += 1
      }
      const entry = tryBlockMapping(text)
      if (entry === null) yamlError(lineNo, 'Expected a "key: value" mapping entry')
      const key = parseKeyToken(entry.keyRaw, lineNo)
      if (FORBIDDEN_KEYS.has(key)) pollutionError(key, `$.${key}`)
      if (Object.hasOwn(result, key)) yamlError(lineNo, `Duplicate key "${key}"`)
      let value: unknown
      if (entry.valueText.length === 0) {
        const next = this.peek()
        if (next !== undefined && next.indent > indent) {
          value = this.parseNode(next.indent, depth + 1)
        } else if (next !== undefined && next.indent === indent && isSequenceStart(next.text)) {
          // A list may sit at the same indentation as its key.
          value = this.parseSequence(indent, depth + 1)
        } else {
          value = null
        }
      } else {
        value = parseInlineValue(entry.valueText, lineNo, depth + 1)
      }
      result[key] = value
    }
    return result
  }

  private parseSequence(indent: number, depth: number): unknown[] {
    if (depth > MAX_DEPTH) {
      const line = this.peek()
      yamlError(line?.line ?? 0, `Maximum nesting depth of ${MAX_DEPTH} exceeded`)
    }
    const result: unknown[] = []
    while (true) {
      const line = this.peek()
      if (line === undefined) break
      if (line.indent < indent) break
      if (line.indent > indent) yamlError(line.line, 'Unexpected indentation')
      if (!isSequenceStart(line.text)) break
      let position = 1
      while (line.text[position] === ' ') position += 1
      const rest = line.text.slice(position)
      const itemIndent = indent + position
      this.index += 1
      if (rest.length === 0) {
        const next = this.peek()
        if (next !== undefined && next.indent > indent) {
          result.push(this.parseNode(next.indent, depth + 1))
        } else {
          result.push(null)
        }
      } else if (isSequenceStart(rest)) {
        yamlError(line.line, 'Nested lists on one line are not supported')
      } else if (tryBlockMapping(rest) !== null) {
        result.push(this.parseMapping(itemIndent, depth + 1, { text: rest, lineNo: line.line }))
      } else {
        result.push(parseInlineValue(rest, line.line, depth + 1))
        const next = this.peek()
        if (next !== undefined && next.indent > indent) {
          yamlError(next.line, 'Unexpected indentation')
        }
      }
    }
    return result
  }
}

function preprocess(yaml: string): SourceLine[] {
  const lines: SourceLine[] = []
  const rawLines = yaml.replace(/^\uFEFF/, '').split(/\r?\n/)
  let documentStarted = false
  let documentEnded = false
  for (let number = 0; number < rawLines.length; number += 1) {
    const raw = rawLines[number] ?? ''
    const withoutComment = stripComment(raw)
    const trimmedEnd = withoutComment.trimEnd()
    if (trimmedEnd.trim().length === 0) continue
    // Markers count only at the start of a line; an indented one is ordinary content.
    if (trimmedEnd === '---' || trimmedEnd === '...') {
      // Nothing may follow `...`, or a second `---`, even when the first document is empty.
      if (trimmedEnd === '...' || lines.length > 0 || documentStarted) documentEnded = true
      documentStarted = true
      continue
    }
    if (documentEnded) yamlError(number + 1, 'Multiple YAML documents are not supported')
    let indent = 0
    while (trimmedEnd.charAt(indent) === ' ') indent += 1
    if (trimmedEnd.charAt(indent) === '\t') {
      yamlError(number + 1, 'Tabs are not allowed for indentation')
    }
    lines.push({ indent, text: trimmedEnd.slice(indent), line: number + 1 })
  }
  return lines
}

export function parseQueryKeysYaml(yaml: string): QueryKeysSpec {
  if (typeof yaml !== 'string') {
    throw new QueryKeysSpecError([
      { path: '$', code: 'expected_string', message: 'Expected YAML input to be a string' },
    ])
  }
  const parser = new YamlParser(preprocess(yaml))
  const parsed = parser.parse()
  return validateQueryKeysSpec(parsed)
}
