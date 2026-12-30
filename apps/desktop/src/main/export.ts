// The export of a summary: the system's save dialog names the file, so the page never does.
import { type BrowserWindow, dialog } from 'electron'
import { randomUUID } from 'node:crypto'
import { access, rename, rm, writeFile } from 'node:fs/promises'
import { basename } from 'node:path'
import css from '../core/print.css?raw'
import {
  type ExportRequest,
  type ExportResult,
  formats,
  type PrintRequest,
  type PrintResult,
} from '../core/report'
import { wordDocument } from './docx'
import { htmlDocument, sheetDocument, textDocument } from './documents'
import { pdfOf, print } from './pdf'

async function content(request: ExportRequest): Promise<Buffer | string> {
  switch (request.format) {
    case 'txt':
      return textDocument(request.text)
    case 'html':
      return htmlDocument(request.text, request.images)
    case 'docx':
      return wordDocument(request.text, request.images)
    case 'pdf':
      return pdfOf(sheetDocument(request.pages, request.images, css))
  }
}

const reasons: Record<string, Extract<ExportResult, { state: 'failed' }>['reason']> = {
  EACCES: 'permission',
  EPERM: 'permission',
  EROFS: 'permission',
  ENOSPC: 'space',
  ENOENT: 'missing',
}

/** Written beside the file and then renamed: a failure leaves no half file and keeps an old one. */
export async function save(path: string, data: Buffer | string): Promise<void> {
  const part = `${path}.${randomUUID()}.part`
  try {
    await writeFile(part, data, { flag: 'wx' })
    await rename(part, path)
  } catch (error) {
    await rm(part, { force: true })
    throw error
  }
}

/** The system's question, for a name it was not asked about. */
async function replace(window: BrowserWindow, path: string): Promise<boolean> {
  const { response } = await dialog.showMessageBox(window, {
    type: 'warning',
    title: 'Export Summary',
    message: `"${basename(path)}" already exists. Do you want to replace it?`,
    buttons: ['Cancel', 'Replace'],
    defaultId: 0,
    cancelId: 0,
    noLink: true,
  })
  return response === 1
}

const exists = (path: string) =>
  access(path).then(
    () => true,
    () => false,
  )

export async function exportSummary(
  window: BrowserWindow,
  request: ExportRequest,
): Promise<ExportResult> {
  const { name, extension } = formats[request.format]
  const { canceled, filePath } = await dialog.showSaveDialog(window, {
    title: 'Export Summary',
    defaultPath: `imaging_summary.${extension}`,
    filters: [{ name, extensions: [extension] }],
  })
  if (canceled || !filePath) return { state: 'cancelled' }
  const path = filePath.toLowerCase().endsWith(`.${extension}`)
    ? filePath
    : `${filePath}.${extension}`
  // The save dialog asked about the name as typed, not about the one with the suffix.
  if (path !== filePath && (await exists(path)) && !(await replace(window, path)))
    return { state: 'cancelled' }
  try {
    await save(path, await content(request))
    return { state: 'done', path }
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException
    return { state: 'failed', reason: reasons[code ?? ''] ?? 'other' }
  }
}

export const printSummary = (
  window: BrowserWindow,
  { pages, images, landscape }: PrintRequest,
): Promise<PrintResult> =>
  print(sheetDocument(pages, images, css, landscape), landscape, window).catch(() => 'failed')
