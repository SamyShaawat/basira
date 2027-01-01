import { dialog, type BrowserWindow, type OpenDialogOptions } from 'electron'
import { isAbsolute } from 'node:path'
import { MAX_FILES } from '../core/limits'
import type { IndexRequest } from '../indexer/read'
import { channels } from '../shared/ipc'
import { type Handle, none, one, oneDialog } from './ipc'
import type { studySession } from './open'

/** Opening, recent studies, samples, cancel and close. */
export function studyIpc(
  handle: Handle,
  study: ReturnType<typeof studySession>,
  appWindow: () => BrowserWindow | undefined,
): void {
  let sent = 0
  const progress = (files: number) => {
    // A few updates a second are enough for the eye.
    if (Date.now() - sent < 50) return
    sent = Date.now()
    appWindow()?.webContents.send(channels.progress, files)
  }
  const dialogs = oneDialog()
  const choose = (
    channel: string,
    options: OpenDialogOptions,
    request: (paths: string[]) => IndexRequest,
  ) =>
    handle(channel, none, () =>
      dialogs({ state: 'cancelled' }, async () => {
        const { canceled, filePaths } = await dialog.showOpenDialog(appWindow()!, options)
        if (canceled || !filePaths.length) return { state: 'cancelled' }
        return await study.open(request(filePaths), progress)
      }),
    )
  choose(
    channels.openFolder,
    { title: 'Select DICOM folder', properties: ['openDirectory'] },
    (paths) => paths,
  )
  choose(
    channels.openDicomdir,
    { title: 'Select DICOMDIR file', properties: ['openFile'] },
    ([path]) => ({ dicomdir: path! }),
  )
  // The preload made these from dropped File objects; the page cannot name a path.
  handle(
    channels.openDropped,
    one(
      (paths) =>
        Array.isArray(paths) &&
        paths.length > 0 &&
        paths.length <= MAX_FILES &&
        paths.every((path) => typeof path === 'string' && isAbsolute(path)),
    ),
    (paths) => study.open(paths as string[], progress),
  )
  handle(channels.openSamples, none, () => study.open('samples', progress))
  handle(channels.cancelOpen, none, () => study.cancel())
  handle(channels.closeStudy, none, () => study.close())
  handle(channels.recent, none, () => study.recent.list())
  handle(channels.clearRecent, none, () => study.recent.clear())
  // By id only: the page cannot name a path.
  handle(
    channels.openRecent,
    one((id) => typeof id === 'string' && !!study.recent.get(id)),
    (id) => {
      const { path, kind } = study.recent.get(id as string)!
      return study.open(kind === 'disc' ? { dicomdir: path } : [path], progress)
    },
  )
}
