// What the pages, the configuration and the tests share.

export const NOTICE = 'Non-Diagnostic Viewer — For Educational & Reference Use Only'

/** The terms for users, in the owner's words. */
export const TERMS =
  'Free to install and use for education and reference. No copying, changing or passing on. Not for diagnosis.'

export const REPOSITORY = 'https://github.com/SamyShaawat/basira'

/** A file of the repository, on the branch that holds the current state. */
export const inRepository = (path: string) => `${REPOSITORY}/blob/dev/${path}`

export const ROADMAP = inRepository('docs/planning/roadmap.md')
export const CHANGELOG = inRepository('CHANGELOG.md')
