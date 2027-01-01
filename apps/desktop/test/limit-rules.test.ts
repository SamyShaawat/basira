import { expect, test } from 'vitest'
import { rulesBroken } from './helpers'

const lines = (count: number) => Array.from({ length: count }, (_, i) => `  x(${i})`).join('\n')
/** A function of this many lines of code, with a blank line and a comment, which do not count. */
const long = (count: number) => `export function a(x: (n: number) => void) {\n\n  // why\n${lines(count - 2)}\n}\n`
/** One path, and one more for each `if`. */
const branched = (count: number) =>
  `export function a(x: number) {\n${'  if (x) x++\n'.repeat(count - 1)}  return x\n}\n`
const nested = (depth: number) =>
  `export function a(x: boolean) {\n${'if (x) {\n'.repeat(depth)}x = false\n${'}\n'.repeat(depth)}}\n`

// The files need not exist: the rules read only the code.
const folders = ['src/core/a.ts', 'test/a.ts', 'e2e/a.ts']

test.each([
  ['max-lines-per-function', long(121), long(120)],
  ['complexity', branched(21), branched(20)],
  ['max-depth', nested(5), nested(4)],
])('%s refuses what is over its limit and takes what is at it', async (rule, over, at) => {
  for (const path of folders) {
    expect(await rulesBroken(path, over), path).toContain(rule)
    expect(await rulesBroken(path, at), path).not.toContain(rule)
  }
})
