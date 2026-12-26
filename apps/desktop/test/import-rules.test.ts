import { ESLint } from 'eslint'
import { join } from 'node:path'
import { expect, test } from 'vitest'

const eslint = new ESLint({ cwd: join(import.meta.dirname, '..') })

// The files need not exist: the rule looks only at paths.
async function broken(filePath: string, code: string): Promise<boolean> {
  const [result] = await eslint.lintText(code, { filePath })
  expect(result!.fatalErrorCount).toBe(0)
  return result!.messages.some((message) => message.ruleId === 'local/boundaries')
}

test.each([
  ['src/renderer/a.ts', "import '../main/index'"],
  ['src/renderer/a.ts', "import '../preload'"],
  ['src/renderer/a.ts', "export * from '../main/index'"],
  ['src/renderer/a.ts', "export const load = () => import('../main/index')"],
  ['src/renderer/a.ts', "export type A = import('../main/index').A"],
  ['src/core/a.ts', "import '../main/index'"],
  ['src/core/a.ts', "import '../renderer/main'"],
  ['src/core/a.ts', "import 'electron'"],
  ['src/core/a.ts', "import 'node:fs'"],
  ['src/core/a.ts', "import 'fs/promises'"],
  ['src/main/a.ts', "import '../renderer/main'"],
  ['src/renderer/features/a/x.ts', "import '../b/internal'"],
  ['src/renderer/features/a/x.ts', "import '../b/parts/internal'"],
  ['src/core/a.ts', "import '../preload'"],
  ['src/shared/a.ts', "import 'electron'"],
  ['src/shared/a.ts', "import 'node:path'"],
  ['src/shared/a.ts', "import '../main/index'"],
  ['src/shared/a.ts', "import '../preload'"],
  ['src/shared/a.ts', "import '../renderer/main'"],
  ['src/preload/a.ts', "import '../main/index'"],
  ['src/preload/a.ts', "import '../renderer/main'"],
  ['src/indexer/a.ts', "import '../main/index'"],
  ['src/indexer/a.ts', "import '../renderer/main'"],
  ['src/indexer/a.ts', "import '../preload'"],
  ['src/renderer/a.ts', "import '../indexer/read'"],
  ['src/preload/a.ts', "import '../indexer/read'"],
  ['src/core/a.ts', "import '../indexer/read'"],
])('%s rejects %s', async (filePath, code) => {
  expect(await broken(filePath, code)).toBe(true)
})

test.each([
  ['src/renderer/a.ts', "import '../core/title'"],
  ['src/main/a.ts', "import 'node:path'"],
  ['src/indexer/a.ts', "import '../core/study'"],
  ['src/indexer/a.ts', "import 'node:fs'"],
  ['src/core/a.ts', "import './title'"],
  ['src/core/a.ts', "import '../shared/ipc'"],
  ['src/preload/a.ts', "import '../shared/ipc'"],
  ['src/preload/a.ts', "import 'electron'"],
  ['src/renderer/features/a/x.ts', "import './internal'"],
  ['src/renderer/features/a/x.ts', "import '../b'"],
  ['src/renderer/features/a/x.ts', "import '../b/index'"],
])('%s allows %s', async (filePath, code) => {
  expect(await broken(filePath, code)).toBe(false)
})
