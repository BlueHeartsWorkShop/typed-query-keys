// Minimal typing for the one Node API the tests use, so @types/node is not needed.
declare module 'node:vm' {
  export function runInNewContext(code: string): unknown
}
