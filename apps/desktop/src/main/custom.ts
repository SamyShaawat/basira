// The Custom provider: the user's own server, asked by OpenAI's chat completions (ADR 0023). What
// it sends is not trusted, and its own words are never shown or logged.
import { readChoice } from '../core/endpoint'
import type { CloudAnswer } from '../shared/ipc'
import type { Message, Options } from './assistant'
import { answered, list, type Step, string } from './cloud'
import type { Fetch } from './key-test'
import { field } from './stream'

function read(event: unknown): Step {
  if (field(event, 'error')) return { failed: 'error' }
  const choice = list(field(event, 'choices'))[0]
  const text = string(field(field(choice, 'delta'), 'content'))
  switch (field(choice, 'finish_reason')) {
    case undefined:
    case null:
      return { text }
    case 'stop':
      return { text, end: true }
    case 'length':
      return { text, cut: true, end: true }
    case 'content_filter':
      return { failed: 'declined' }
    default:
      return { failed: 'error' }
  }
}

export const custom =
  (fetch: Fetch) =>
  async (choice: string, messages: Message[], { tokens, ...options }: Options): Promise<CloudAnswer> => {
    const { model, url } = readChoice(choice)!
    const body = {
      model,
      messages: messages.map(({ role, content, images }) => ({
        role,
        content: images?.length
          ? [
              { type: 'text', text: content },
              ...images.map((image) => ({
                type: 'image_url',
                image_url: { url: `data:image/png;base64,${image}` },
              })),
            ]
          : content,
      })),
      max_tokens: tokens,
      stream: true,
    }
    return answered(
      (signal) =>
        fetch(`${url}/chat/completions`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
          // A redirect could name any host.
          redirect: 'error',
          cache: 'no-store',
          credentials: 'omit',
          signal,
        }),
      read,
      options,
    )
  }
