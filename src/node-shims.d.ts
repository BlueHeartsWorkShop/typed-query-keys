// Minimal Node typings for the zero-dependency CLI, so @types/node is not needed.
declare module 'node:fs' {
  export function readFileSync(path: string, encoding: 'utf8'): string
  export function writeFileSync(path: string, data: string, encoding: 'utf8'): void
}
