import type { IpcMain, IpcMainInvokeEvent } from 'electron'

/** ipcMain.handle, but only for our own page's main frame and the expected arguments. */
export function handle(
  ipc: Pick<IpcMain, 'handle'>,
  channel: string,
  origin: string,
  valid: (args: unknown[]) => boolean,
  handler: (...args: unknown[]) => unknown,
): void {
  ipc.handle(channel, (event: IpcMainInvokeEvent, ...args: unknown[]) => {
    const frame = event.senderFrame
    // One generic error: nothing from the refused call is echoed.
    if (!frame || frame.parent || frame.origin !== origin || !valid(args))
      throw new Error('refused')
    return handler(...args)
  })
}
