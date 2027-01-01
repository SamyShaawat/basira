// The limits of opening local files, in one place. The files are not trusted.

/** Files examined in one open; the rest are not read. */
export const MAX_FILES = 20_000
/** Directory entries of any kind looked at in one open, so that a tree of empty folders ends. */
export const MAX_ENTRIES = 100_000
/** Folder levels below a chosen or dropped folder. */
export const MAX_DEPTH = 16
/** A larger file is skipped: it would be held in memory when it is shown. */
export const MAX_FILE_BYTES = 2 * 1024 ** 3
/** A larger DICOMDIR is refused: it is read whole. Real ones are a few megabytes at most. */
export const MAX_DICOMDIR_BYTES = 64 * 1024 * 1024
/** First read of a file. It grows fourfold while the pixel data has not been reached. */
export const HEADER_BYTES = 64 * 1024
/** A header larger than this is given up. */
export const MAX_HEADER_BYTES = 16 * 1024 * 1024
/** Silence of the reading process after which it is taken to hang on a file, and stopped. */
export const FILE_TIMEOUT_MS = 10_000
/** Skipped files listed to the page; the count stays exact. */
export const MAX_SKIPPED_LISTED = 1000
/** Minutes without a key or the pointer after which a signed-in user is locked out. */
export const IDLE_MINUTES = 15
/** Minutes that sign-in waits for the answer of the browser. */
export const SIGN_IN_MINUTES = 5
/** Characters of one text shown from a file or a file name. */
export const MAX_TEXT = 256
