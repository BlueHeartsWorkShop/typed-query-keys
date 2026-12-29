#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs'
import {
  QueryKeysSpecError,
  generateQueryKeysCode,
  parseQueryKeysYaml,
} from './spec'
import type { QueryKeysSpec } from './spec'

declare const process: {
  readonly argv: string[]
  readonly stdout: { write(chunk: string): boolean }
  readonly stderr: { write(chunk: string): boolean }
  exitCode?: number
}

const USAGE = `Usage:
  typed-query-keys validate <input.yaml>
  typed-query-keys generate <input.yaml> [-o <out.ts>]
`

function fail(message: string): never {
  process.stderr.write(`${message}\n`)
  process.exitCode = 1
  throw new CliExit()
}

class CliExit extends Error {}

function reportSpecError(error: QueryKeysSpecError): never {
  process.stderr.write(`${error.message}\n`)
  process.exitCode = 1
  throw new CliExit()
}

function run(args: readonly string[]): void {
  const [command, ...rest] = args
  if (command === undefined || command === '--help' || command === '-h' || command === 'help') {
    process.stdout.write(USAGE)
    return
  }
  if (command !== 'validate' && command !== 'generate') {
    fail(`Unknown command "${command}"\n\n${USAGE}`)
  }

  let inputPath: string | undefined
  let outputPath: string | undefined
  for (let index = 0; index < rest.length; index += 1) {
    const arg = rest[index]
    if (arg === undefined) continue
    if (command === 'generate' && arg === '-o') {
      const next = rest[index + 1]
      if (next === undefined) fail('Missing path after -o')
      outputPath = next
      index += 1
      continue
    }
    if (command === 'generate' && arg.startsWith('--output=')) {
      outputPath = arg.slice('--output='.length)
      continue
    }
    if (command === 'generate' && arg === '--output') {
      const next = rest[index + 1]
      if (next === undefined) fail('Missing path after --output')
      outputPath = next
      index += 1
      continue
    }
    if (arg.startsWith('-')) fail(`Unknown option "${arg}"\n\n${USAGE}`)
    if (inputPath !== undefined) fail(`Unexpected argument "${arg}"\n\n${USAGE}`)
    inputPath = arg
  }

  if (inputPath === undefined) fail(`Missing input file\n\n${USAGE}`)

  let source = ''
  try {
    source = readFileSync(inputPath, 'utf8')
  } catch (error) {
    fail(`Failed to read "${inputPath}": ${error instanceof Error ? error.message : String(error)}`)
  }

  let spec: QueryKeysSpec
  try {
    spec = parseQueryKeysYaml(source)
  } catch (error) {
    if (error instanceof QueryKeysSpecError) reportSpecError(error)
    throw error
  }

  if (command === 'validate') {
    process.stdout.write(`Valid query keys spec: ${inputPath}\n`)
    return
  }

  const code = generateQueryKeysCode(spec)
  if (outputPath === undefined) {
    process.stdout.write(code)
  } else {
    try {
      writeFileSync(outputPath, code, 'utf8')
    } catch (error) {
      fail(`Failed to write "${outputPath}": ${error instanceof Error ? error.message : String(error)}`)
    }
    process.stdout.write(`Generated ${outputPath}\n`)
  }
}

try {
  run(process.argv.slice(2))
} catch (error) {
  if (error instanceof CliExit) {
    // exitCode already set
  } else if (error instanceof QueryKeysSpecError) {
    process.stderr.write(`${error.message}\n`)
    process.exitCode = 1
  } else {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
    process.exitCode = 1
  }
}
