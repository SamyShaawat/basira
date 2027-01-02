// Starlight's own loader, and then the text that the pages ask for (see include.ts).
import { docsLoader } from '@astrojs/starlight/loaders'
import type { Loader, LoaderContext } from 'astro/loaders'
import { readFileSync } from 'node:fs'
import { DATA } from './data.ts'
import { expand, targets } from './include.ts'

async function fill({ store, config, renderMarkdown, generateDigest }: LoaderContext) {
  const repository = new URL('../', config.root)
  const read = (file: string) => readFileSync(new URL(file, repository), 'utf8').replaceAll('\r\n', '\n')
  const base = config.base.replace(/\/$/, '')
  const data = (name: string) => DATA[name]?.({ repository, base, read })
  const pages = store.values().map((entry) => ({
    entry,
    id: entry.id,
    title: String(entry.data['title']),
    body: entry.body ?? '',
  }))
  const found = targets(pages, read)
  for (const page of pages) {
    const text = expand(page, found, { base, read, data })
    if (text === page.body) continue
    const rendered = await renderMarkdown(text, { fileURL: new URL(page.entry.filePath!, config.root) })
    store.set({ ...page.entry, rendered, digest: generateDigest(text) })
  }
}

export function pagesWithSources(): Loader {
  const docs = docsLoader()
  return {
    name: 'basira-pages',
    load: async (context) => {
      await docs.load(context)
      await fill(context)
    },
  }
}
