// The one answer that is being written, over all kinds of work: starting it, telling its text as it
// grows, and stopping it.
import { blocksOf, type Depth, depths, unfenced } from '../core/analysis'
import type { RemoteId } from '../core/providers'
import type { CloudAnswer, LocalAnswer } from '../shared/ipc'
import type { Message, Options } from './assistant'

export type Models = {
  local: (
    model: string,
    messages: Message[],
    options: Options & { think?: boolean; room?: number },
  ) => Promise<LocalAnswer>
  cloud: (
    provider: RemoteId,
    model: string,
    messages: Message[],
    options: Options & { depth?: Depth },
  ) => Promise<CloudAnswer>
}

type Kind = 'test' | 'analysis' | 'chat' | 'summary' | 'plan'
export type Where = { provider?: RemoteId; model: string }
export type Result = LocalAnswer | CloudAnswer

export function answering({ local, cloud }: Models) {
  /** The answer that is being written. */
  let talking: { kind: Kind; stop: AbortController } | undefined

  type Limits = { tokens: number; depth?: Depth; room?: number }
  type Talk = NonNullable<typeof talking>

  /** One piece of work with a model, which Stop ends as a whole. */
  async function job(kind: Kind, work: (mine: Talk) => Promise<Result>): Promise<Result> {
    if (talking) throw new Error('refused')
    const mine = (talking = { kind, stop: new AbortController() })
    const answer = await work(mine)
    if (talking === mine) talking = undefined
    return answer
  }

  /** One request of a job, whose answer's text is told a few times a second. */
  async function request(
    mine: Talk,
    { provider, model }: Where,
    messages: Message[],
    { tokens, depth, room }: Limits,
    tell: (text: string) => void,
  ): Promise<Result> {
    const blocks = blocksOf(messages.at(-1)!.content)
    let latest: string | undefined
    let timer: NodeJS.Timeout | undefined
    const flush = () => {
      clearTimeout(timer)
      timer = undefined
      // Nothing of a stopped answer reaches the page: it may be showing the next one.
      if (latest !== undefined && talking === mine) tell(unfenced(latest, blocks, true))
      latest = undefined
    }
    const options = {
      tokens,
      signal: mine.stop.signal,
      onText: (text: string) => {
        latest = text
        timer ??= setTimeout(flush, 250)
      },
    }
    const answer = await (provider
      ? cloud(provider, model, messages, { ...options, depth })
      : local(model, messages, { ...options, think: !!depth && depths[depth].think, room }))
    flush()
    return answer.state === 'done' ? { ...answer, text: unfenced(answer.text, blocks) } : answer
  }

  /** A job of one request. */
  const talk = (
    kind: Kind,
    where: Where,
    messages: Message[],
    limits: Limits,
    tell: (text: string) => void,
  ) => job(kind, (mine) => request(mine, where, messages, limits, tell))

  /** Ends the transfer, so that the model does not go on writing for nobody. */
  function stop(kind: Kind): void {
    if (talking?.kind !== kind) return
    talking.stop.abort()
    talking = undefined
  }

  return { job, request, talk, stop }
}
