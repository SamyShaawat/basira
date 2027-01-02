// One source for each text. A page of the documentation names where its text comes from:
//   <!-- from: docs/guide/user-guide.md # Opening studies -->   a section, by its heading
//   <!-- from: TERMS.txt -->                                    a whole file
//   <!-- data: changelog -->                                    text made from data (see data.ts)
//   [the Download page](site:download/)                        a page of this site
// The section's links become links between pages. Anything that cannot be resolved stops the build.

export const DIRECTIVE = /^<!-- (from|data): (.+?) -->$/gm

/** Pages that are the whole of a file, though they do not take its text by heading. */
const PAGE_OF_FILE: Record<string, string> = {
  'docs/planning/roadmap.md': 'docs/roadmap',
  'CHANGELOG.md': 'docs/changelog',
  'SECURITY.md': 'docs/security',
}

/** Files and folders for developers that have no page: their links stay as plain text. */
const NAMED_ONLY = ['docs/adr/', '.github/', 'services/', 'deploy/', 'tools/']

type Heading = { level: number; text: string; line: number }

export type Source = { file: string; heading: string | undefined }

export function sourcesOf(body: string): Source[] {
  return [...body.matchAll(DIRECTIVE)]
    .filter(([, kind]) => kind === 'from')
    .map(([, , spec]) => {
      const [file, ...heading] = spec!.split(' # ')
      return { file: file!, heading: heading.join(' # ') || undefined }
    })
}

/** As GitHub and Starlight make the address of a heading. */
export const slug = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-')

function headings(lines: string[]): Heading[] {
  let fenced = false
  return lines.flatMap((text, line) => {
    if (text.startsWith('```')) fenced = !fenced
    const found = !fenced && /^(#{1,6}) (.+)$/.exec(text)
    return found ? [{ level: found[1]!.length, text: found[2]!, line }] : []
  })
}

/** The lines of a section and the headings inside it, its own first. */
export function section(text: string, file: string, heading: string) {
  const lines = text.split('\n')
  const all = headings(lines)
  const start = all.findIndex((candidate) => candidate.text === heading)
  const own = all[start]
  if (!own) throw new Error(`${file} has no heading "${heading}"`)
  const next = all.slice(start + 1).find((candidate) => candidate.level <= own.level)
  const end = next?.line ?? lines.length
  return {
    lines: lines.slice(own.line, end),
    headings: all.slice(start).filter((candidate) => candidate.line < end),
  }
}

type Page = { id: string; title: string; body: string }
type Target = { page: string; anchor: string }

/** Where each heading of each source is shown: "file#anchor" and "file". */
export function targets(pages: Page[], read: (file: string) => string): Map<string, Target> {
  const found = new Map<string, Target>()
  for (const [file, page] of Object.entries(PAGE_OF_FILE)) found.set(file, { page, anchor: '' })
  for (const { id, title, body } of pages)
    for (const { file, heading } of sourcesOf(body)) {
      if (!found.has(file)) found.set(file, { page: id, anchor: '' })
      if (heading === undefined) continue
      for (const inside of section(read(file), file, heading).headings)
        found.set(`${file}#${slug(inside.text)}`, {
          page: id,
          // The heading that a page's title already says is not shown again.
          anchor: inside.text === title ? '' : slug(inside.text),
        })
    }
  return found
}

function linked(text: string, file: string, found: Map<string, Target>, base: string): string {
  return text.replace(/\[([^\]]*)\]\(([^)\s]+)\)/g, (link, label: string, address: string) => {
    if (/^(https?|mailto):/.test(address)) return link
    const to = new URL(address, new URL(file, 'file:///'))
    const path = address.startsWith('#') ? file : to.pathname.slice(1)
    const target = found.get(`${path}${to.hash}`)
    if (target) return `[${label}](${base}/${target.page}/${target.anchor && `#${target.anchor}`})`
    if (NAMED_ONLY.some((folder) => path.startsWith(folder))) return label
    throw new Error(`${file}: "${address}" is on no page of the website`)
  })
}

/** The text of a source as a page shows it. A section's headings begin at the second level. */
function included({ file, heading }: Source, title: string, read: (file: string) => string): string {
  const text = read(file)
  // A licence or terms file: without its first line, which the page's heading says.
  if (heading === undefined) return text.slice(text.indexOf('\n') + 1)
  const { lines, headings: inside } = section(text, file, heading)
  const own = inside[0]!
  const repeats = own.text === title
  const shift = own.level - (repeats ? 1 : 2)
  for (const each of inside) {
    const at = each.line - own.line
    lines[at] = `${'#'.repeat(each.level - shift)} ${each.text}`
  }
  return lines.slice(repeats ? 1 : 0).join('\n')
}

/** The page's body with each directive replaced by its text. `data` makes the "data" kind. */
export function expand(
  page: Page,
  found: Map<string, Target>,
  { base, read, data }: { base: string; read: (file: string) => string; data: (name: string) => string | undefined },
) {
  const own = page.body.replaceAll('](site:', `](${base}/`)
  const text = own.replace(DIRECTIVE, (line, kind: string, spec: string) => {
    if (kind === 'data') {
      const text = data(spec)
      if (text === undefined) throw new Error(`${page.id}: no data "${spec}"`)
      return text
    }
    const [source] = sourcesOf(line)
    return linked(included(source!, page.title, read), source!.file, found, base)
  })
  // Notes to ourselves, such as where a picture is still missing, are not published.
  return text.replace(/<!--[\s\S]*?-->\n?/g, '')
}
