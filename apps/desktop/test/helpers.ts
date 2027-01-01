// What several unit test files share.
import { ESLint } from 'eslint'
import tseslint from 'typescript-eslint'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, vi } from 'vitest'
import { MAX_PICTURE } from '../src/core/analysis'
import type { Helper } from '../src/main/open'

/** Writes a file under a folder, making the folders it needs, and returns its path. */
export async function writeIn(root: string, name: string, data: Buffer | string): Promise<string> {
  const path = join(root, name)
  await mkdir(join(path, '..'), { recursive: true })
  await writeFile(path, data)
  return path
}

/** The first bytes of a PNG, and one more. */
export const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])

/** A picture of this many bytes that begins as a PNG. */
export function pictureOf(length: number) {
  const bytes = new Uint8Array(length)
  bytes.set(PNG)
  return bytes
}

/** What no request takes for its picture. */
export const badPictures = [pictureOf(MAX_PICTURE + 1), PNG.slice(0, 7), [...PNG]]

/** Names a case of a request in a failure: a picture by its size, which is quick. */
export const caseName = (more: object) =>
  JSON.stringify(more, (_key, value: unknown) =>
    value instanceof Uint8Array ? `${value.length} bytes` : value,
  ).slice(0, 60)

/** A helper process that does what the test says. */
export function fakeHelper(postMessage: Helper['postMessage'] = () => {}) {
  const listeners: Record<string, (message?: unknown) => void> = {}
  const helper: Helper = {
    postMessage,
    on: (event: string, listener: (message: never) => void) =>
      void (listeners[event] = listener as (message?: unknown) => void),
    kill: vi.fn(() => true),
  }
  return { helper, send: (m: unknown) => listeners['message']!(m), exit: () => listeners['exit']!() }
}

const eslint = new ESLint({
  cwd: join(import.meta.dirname, '..'),
  // Rules that need types cannot read a file that is in no project.
  overrideConfig: tseslint.configs.disableTypeChecked,
})

/** The lint rules that this code breaks at this path. The file need not exist. */
export async function rulesBroken(filePath: string, code: string) {
  const [result] = await eslint.lintText(code, { filePath })
  expect(result!.fatalErrorCount).toBe(0)
  return result!.messages.map((message) => message.ruleId!)
}
