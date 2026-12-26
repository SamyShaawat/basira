// The rules of a DICOMDIR reference. The DICOMDIR is not trusted.

/**
 * The names a Referenced File ID is made of, or undefined when one could leave the media
 * folder: empty, '.', '..', or holding a slash, a colon or a control character.
 */
export function reference(fileId: string): string[] | undefined {
  const parts = fileId.split('\\').map((part) => part.replace(/^ +| +$/g, ''))
  const safe = (part: string) => part !== '' && part !== '.' && part !== '..' && !/[/:\p{Cc}]/u.test(part)
  return parts.every(safe) ? parts : undefined
}

/** The name that differs in case only: disc file systems are often shown in lower case. */
export const match = (names: string[], wanted: string) => {
  const lower = wanted.toLowerCase()
  return names.find((name) => name.toLowerCase() === lower)
}
