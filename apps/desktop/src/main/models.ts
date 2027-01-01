// The newest version of each model line, from the list the provider gives for the stored key.
// What a provider sends is not trusted: only ids that match our own patterns are kept.
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { newest, otherModels, providerIds, providers, type Models, type ProviderId } from '../core/providers'
import { ask, type Fetch } from './key-test'

/** One page of a list. The largest, OpenRouter's public one, was 1 MB on 2026-12-27. */
export const MAX_LIST_BYTES = 8 * 1024 * 1024
export const MAX_PAGES = 5
const DAY = 24 * 60 * 60 * 1000

const field = (value: unknown, name: string) =>
  (value as Record<string, unknown> | null | undefined)?.[name]
const has = (list: unknown, item: string) => Array.isArray(list) && list.includes(item)

/** The first page's address with the provider's cursor, or nothing for the last page. */
function after(url: string, name: string, cursor: unknown): string | undefined {
  if (typeof cursor !== 'string' || !cursor || cursor.length > 512) return
  const next = new URL(url)
  next.searchParams.set(name, cursor)
  return next.href
}

type List = {
  url: string
  items: string
  /** The id of an entry that can read images and write text, as far as the list says. */
  id: (entry: unknown) => unknown
  next: (body: unknown) => string | undefined
}

const openai = 'https://api.openai.com/v1/models?limit=10000'
const gemini = 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000'
const claude = 'https://api.anthropic.com/v1/models?limit=1000'
const openrouter = 'https://openrouter.ai/api/v1/models'

const lists: Record<ProviderId, List> = {
  // OpenAI's list says nothing about what a model can do.
  openai: {
    url: openai,
    items: 'data',
    id: (entry) => field(entry, 'id'),
    next: (body) =>
      field(body, 'has_more') === true
        ? after(openai, 'after', field(body, 'last_id'))
        : undefined,
  },
  // Gemini's says how a model is called, not what it reads.
  gemini: {
    url: gemini,
    items: 'models',
    id: (entry) =>
      has(field(entry, 'supportedGenerationMethods'), 'generateContent') &&
      String(field(entry, 'name')).replace(/^models\//, ''),
    next: (body) => after(gemini, 'pageToken', field(body, 'nextPageToken')),
  },
  claude: {
    url: claude,
    items: 'data',
    id: (entry) =>
      field(field(field(entry, 'capabilities'), 'image_input'), 'supported') === true &&
      field(entry, 'id'),
    next: (body) =>
      field(body, 'has_more') === true
        ? after(claude, 'after_id', field(body, 'last_id'))
        : undefined,
  },
  openrouter: {
    url: openrouter,
    items: 'data',
    id: (entry) =>
      has(field(field(entry, 'architecture'), 'input_modalities'), 'image') &&
      // Text and nothing else: a model that also draws or speaks is for something else.
      String(field(field(entry, 'architecture'), 'output_modalities')) === 'text' &&
      field(entry, 'id'),
    // Only further pages of the same list.
    next: (body) => {
      const link = field(field(body, 'links'), 'next')
      if (typeof link !== 'string') return
      const next = new URL(link, openrouter)
      return next.href.startsWith(`${openrouter}?`) ? next.href : undefined
    },
  },
}

/** The usable ids of one page, and the address of the next. Throws on what is no list. */
export function readPage(id: ProviderId, body: unknown): { ids: string[]; next?: string } {
  const list = lists[id]
  const entries = field(body, list.items)
  if (!Array.isArray(entries)) throw new Error('not a list')
  return {
    ids: entries.map(list.id).filter((found) => typeof found === 'string'),
    next: list.next(body),
  }
}

export async function json(response: Response): Promise<unknown> {
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of response.body!) {
    // Leaving the loop ends the transfer.
    if ((size += chunk.length) > MAX_LIST_BYTES) throw new Error('too large')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

type Entry = {
  at: number
  /** Our lines, and what else the last good list held. */
  models: Record<string, string>
  others: Record<string, string>
}

export function modelStore(
  file: string,
  key: (id: ProviderId) => Promise<string | undefined>,
  fetch: Fetch,
) {
  const running = new Map<ProviderId, Promise<void>>()

  /** The file, checked: a damaged one, or a wrong field, counts as not there. */
  function read(): Record<ProviderId, Entry> {
    let stored: unknown
    try {
      stored = JSON.parse(readFileSync(file, 'utf8'))
    } catch {
      // None yet, or damaged.
    }
    return Object.fromEntries(
      providers.map((provider) => {
        const entry = field(stored, provider.id)
        const at = field(entry, 'at')
        const models = provider.models.flatMap((line): [string, string][] => {
          const id = field(field(entry, 'models'), line.id)
          return typeof id === 'string' && line.pattern.test(id) ? [[line.id, id]] : []
        })
        const listed = field(entry, 'others')
        const others = otherModels(
          provider.id,
          Array.isArray(listed) ? listed.filter((id): id is string => typeof id === 'string') : [],
        )
        return [
          provider.id,
          { at: typeof at === 'number' ? at : 0, models: Object.fromEntries(models), others },
        ]
      }),
    ) as Record<ProviderId, Entry>
  }

  async function update(id: ProviderId): Promise<void> {
    try {
      const secret = await key(id)
      if (!secret) return
      let ids: string[] = []
      let url: string | undefined = lists[id].url
      for (let page = 0; url && page < MAX_PAGES; page++) {
        const response: Response = await ask(id, url, secret, fetch)
        if (!response.ok) {
          void response.body?.cancel()
          return
        }
        const found = readPage(id, await json(response))
        ids = ids.concat(found.ids)
        url = found.next
      }
      const entries = read()
      const { models } = entries[id]
      // A line of ours that the list does not have keeps what it had; the rest is the list's.
      for (const line of providers.find((provider) => provider.id === id)!.models) {
        const found = newest(line, ids)
        if (found) models[line.id] = found
      }
      entries[id] = { at: Date.now(), models, others: otherModels(id, ids) }
      const stored = providerIds.map((id) => {
        const { at, models, others } = entries[id]
        return [id, { at, models, others: Object.values(others) }]
      })
      writeFileSync(`${file}.tmp`, JSON.stringify(Object.fromEntries(stored)))
      renameSync(`${file}.tmp`, file)
    } catch {
      // No answer, or nothing that can be used or written: the last good list stays. Nothing is
      // logged or shown.
    }
  }

  return {
    /** The exact model of each line: from the last good list, else the built-in one. */
    current(this: void): Models {
      const entries = read()
      return Object.fromEntries(
        providers.map(({ id, models }) => [
          id,
          Object.fromEntries([
            ...models.map((line) => [line.id, entries[id].models[line.id] ?? line.model]),
            ...Object.entries(entries[id].others),
          ]),
        ]),
      ) as Models
    },
    /**
     * Fetches the provider's list if the stored one is older than a day, or `now`, as after a new
     * key. One fetch for a provider at a time.
     */
    refresh(id: ProviderId, now = false): Promise<void> {
      const busy = running.get(id)
      // A new key is asked about after the fetch that may still use the old one.
      if (busy) return now ? busy.then(() => this.refresh(id, true)) : busy
      const age = Date.now() - read()[id].at
      // A time in the future is no time: the clock was changed.
      if (!now && age >= 0 && age < DAY) return Promise.resolve()
      const next = update(id).finally(() => running.delete(id))
      running.set(id, next)
      return next
    },
  }
}
