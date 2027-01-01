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

/** `handle` bound to the window's ipcMain and to our page's origin. */
export type Handle = (
  channel: string,
  valid: (args: unknown[]) => boolean,
  handler: (...args: unknown[]) => unknown,
) => void

export const none = (args: unknown[]) => args.length === 0

/** One argument that passes, and nothing after it. */
export const one =
  (check: (value: unknown) => boolean) =>
  ([value, ...rest]: unknown[]) =>
    !rest.length && check(value)

/** One native dialog at a time: a call while one is open is answered with `busy`. */
export function oneDialog() {
  let open = false
  return async <Answer, Busy>(busy: Busy, run: () => Promise<Answer>): Promise<Answer | Busy> => {
    if (open) return busy
    open = true
    try {
      return await run()
    } finally {
      open = false
    }
  }
}
