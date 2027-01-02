const base = import.meta.env.BASE_URL.replace(/\/$/, '')

/** The address of a path of this site, under the base path. */
export const url = (path: string) => `${base}${path}`
