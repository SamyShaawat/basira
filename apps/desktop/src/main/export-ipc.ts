import type { BrowserWindow } from 'electron'
import {
  type ExportRequest,
  exportRequest,
  type PrintRequest,
  printRequest,
} from '../core/report'
import { channels } from '../shared/ipc'
import { exportSummary, printSummary } from './export'
import { type Handle, one, oneDialog } from './ipc'

/** Export and print. */
export function exportIpc(handle: Handle, appWindow: () => BrowserWindow | undefined): void {
  const exporting = oneDialog()
  handle(channels.exportSummary, one(exportRequest), (request) =>
    exporting({ state: 'cancelled' }, () =>
      exportSummary(appWindow()!, request as ExportRequest),
    ),
  )
  const printing = oneDialog()
  handle(channels.printSummary, one(printRequest), (request) =>
    printing('cancelled', () => printSummary(appWindow()!, request as PrintRequest)),
  )
}
