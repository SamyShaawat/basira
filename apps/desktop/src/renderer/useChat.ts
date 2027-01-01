// The conversation with the chosen model. It lives in the App, like the analysis: it goes on
// while another tab, the start page or another series is shown. It ends with its study.
import { useEffect, useRef, useState } from 'react'
import { type Depth, depths } from '../core/analysis'
import { turns } from '../core/chat'
import type { Patient } from '../core/patient'
import type { RemoteId } from '../core/providers'
import type { ModelAnswer } from '../shared/ipc'
import { why } from './useAnalysis'
import { loadViewport, message } from './viewportLoader'
import type { Voi } from './viewport'

export type Exchange = {
  question: string
  /** The answer, as far as it is written. */
  text: string
  state: 'running' | 'done' | 'stopped' | 'failed'
  error?: string
  cut?: boolean
}
export type Ask = {
  question: string
  provider?: RemoteId
  model: string
  depth: Depth
  tokens: number
  patient?: Patient
  /** The image on the screen, if it goes along. */
  image?: { instance: string; voi?: Voi }
}

export function useChat() {
  const [exchanges, setExchanges] = useState<Exchange[]>([])
  // What is typed and whether the image goes along: kept while another tab is shown.
  const [draft, setDraft] = useState('')
  const [picture, setPicture] = useState(false)
  /** The status bar tells that the answer is finished, until another series is shown. */
  const [told, setTold] = useState(false)
  /** The answer that is awaited; what an older one still brings is dropped. */
  const current = useRef<object>(undefined)
  /** Stops that main has not confirmed. */
  const stopping = useRef(0)

  /** Changes the last exchange, the only one that can still change. */
  const change = (next: (last: Exchange) => Partial<Exchange>) =>
    setExchanges((all) => all.map((one, i) => (i < all.length - 1 ? one : { ...one, ...next(one) })))

  useEffect(
    () =>
      window.basira.onLocalChatText((text) => {
        // Text that main told before it stopped can still arrive, when the next answer has begun.
        if (stopping.current) return
        // Nothing is added to an answer that has ended.
        change((last) => (last.state === 'running' ? { text } : {}))
      }),
    [],
  )

  async function send({ question, provider, model, depth, tokens, patient, image }: Ask) {
    if (current.current) return
    const mine = (current.current = {})
    const sent = turns(exchanges, question)
    setDraft('')
    setTold(false)
    setExchanges((all) => [...all, { question, text: '', state: 'running' }])
    const end = (next: Partial<Exchange>) => {
      current.current = undefined
      setTold(true)
      change(() => next)
    }
    let picture: Uint8Array | undefined
    if (image) {
      try {
        const loaded = await loadViewport()
        picture = (await loaded.png(image.instance, depths[depth].side, image.voi))?.bytes
      } catch (error) {
        if (current.current === mine) end({ state: 'failed', error: message(error) })
        return
      }
      if (current.current !== mine) return
    }
    const answer = await window.basira
      .localChat({
        ...(provider && { provider }),
        model,
        turns: sent,
        depth,
        tokens,
        ...(patient && { patient }),
        ...(picture && { image: picture }),
      })
      .catch((): ModelAnswer => ({ state: 'failed', reason: 'error' }))
    if (current.current !== mine) return
    if (answer.state === 'done' && answer.text.trim())
      return end({ state: 'done', text: answer.text, cut: answer.cut })
    end({ state: 'failed', error: why(answer, model, provider) })
  }

  /** Keeps what is written and drops the rest. */
  function stop() {
    if (!current.current) return
    current.current = undefined
    setTold(true)
    change(() => ({ state: 'stopped' }))
    stopping.current++
    void window.basira.localStopChat().finally(() => stopping.current--)
  }

  /** Back to the greeting. */
  function clear() {
    stop()
    setExchanges([])
    setTold(false)
  }

  return {
    exchanges,
    running: exchanges.at(-1)?.state === 'running',
    told,
    draft,
    setDraft,
    picture,
    setPicture,
    send,
    stop,
    clear,
    /** The study is gone: nothing of the conversation stays. */
    reset() {
      clear()
      setDraft('')
      setPicture(false)
    },
    /** Another series is shown, or an analysis starts: the status bar is free again. */
    seen: () => setTold(false),
  }
}
