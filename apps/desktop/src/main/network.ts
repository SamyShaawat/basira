import type { Session } from 'electron'

/** Cancels every request that is not allowed, and denies every permission. */
export function lock(target: Session, allowed: (url: URL) => boolean): void {
  target.webRequest.onBeforeRequest((details, callback) =>
    callback({ cancel: !allowed(new URL(details.url)) }),
  )
  target.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  target.setPermissionCheckHandler(() => false)
  target.setDevicePermissionHandler(() => false)
  // Chromium downloads dictionaries past the filter, even with spellcheck off in the window.
  target.setSpellCheckerLanguages([])
}
