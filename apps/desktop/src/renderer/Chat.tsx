// The Chat tab. What a model wrote is shown as plain text only.
import { useLayoutEffect, useRef } from 'react'
import { MAX_QUESTION } from '../core/chat'
import { PatientSent } from './Dialog'
import { CUT, NOTE } from './Observations'
import type { Exchange, useChat } from './useChat'

const GREETING =
  "Hello! I'm your AI imaging assistant for educational use. Ask questions about the images " +
  "you're viewing."

export type ChatProps = {
  chat: ReturnType<typeof useChat>
  /** A picture of the series may have text drawn into it. */
  burned: boolean
  /** The patient's details go along with a question. */
  patient: boolean
  onSend: () => void
}

type Props = ChatProps & {
  /** The chosen cloud provider, which gets the questions and the ticked picture. */
  cloud?: string
  /** Why no question can be sent now. */
  blocked?: string
}

function Answer({ text, state, error, cut }: Exchange) {
  return (
    <li className="bubble">
      <strong>AI Assistant</strong>
      {state === 'running' ? (
        <p>{text || 'Thinking...'}</p>
      ) : (
        text.trim() && (
          <>
            <p>{NOTE}</p>
            <p>{text.trim()}</p>
          </>
        )
      )}
      {cut && <em>{CUT}</em>}
      {state === 'stopped' && <em>Stopped.</em>}
      {error && <p role="alert">{error}</p>}
    </li>
  )
}

export function Chat({ chat, burned, patient, onSend, cloud, blocked }: Props) {
  const { exchanges, running, draft, picture } = chat
  const list = useRef<HTMLDivElement>(null)
  // The list follows its end, unless the user has scrolled away from it.
  const atEnd = useRef(true)
  useLayoutEffect(() => {
    if (atEnd.current) list.current!.scrollTop = list.current!.scrollHeight
  })
  const off = !!blocked

  function send() {
    if (off || running || !draft.trim()) return
    atEnd.current = true
    onSend()
  }

  const where = cloud ?? 'Ollama on this PC'
  const reason =
    blocked ??
    (picture
      ? `1 image will be sent to ${where}.`
      : cloud
        ? `Your questions will be sent to ${cloud}.`
        : '')

  return (
    <div className="chat">
      <div className="head">
        <h2>Chat with AI</h2>
        <button type="button" className="button" onClick={chat.clear}>
          Clear
        </button>
      </div>
      {/* Focusable so that the keyboard can scroll it. */}
      <div
        ref={list}
        className="conversation"
        role="region"
        aria-label="Conversation"
        tabIndex={0}
        onScroll={({ currentTarget: e }) => {
          atEnd.current = e.scrollHeight - e.scrollTop - e.clientHeight < 8
        }}
      >
        <ul>
          <li className="bubble">
            <strong>AI Assistant</strong>
            <p>{GREETING}</p>
          </li>
          {exchanges.map((exchange, i) => [
            <li key={`q${i}`} className="bubble you">
              <strong>You</strong>
              <p>{exchange.question}</p>
            </li>,
            <Answer key={`a${i}`} {...exchange} />,
          ])}
        </ul>
      </div>
      <label className="include">
        <input
          type="checkbox"
          checked={picture}
          onChange={(event) => chat.setPicture(event.target.checked)}
        />
        Include the image on screen
      </label>
      {reason && (
        <p id="chat-reason" className="sent">
          {reason}
        </p>
      )}
      {!off && patient && <PatientSent />}
      {!off && picture && burned && (
        <p className="burned">
          This image may have text drawn into it, such as a name. It is part of the picture that is
          sent.
        </p>
      )}
      <div className="ask">
        <input
          type="text"
          aria-label="Ask a question about the images..."
          placeholder="Ask a question about the images..."
          maxLength={MAX_QUESTION}
          value={draft}
          onChange={(event) => chat.setDraft(event.target.value)}
          onKeyDown={(event) => {
            const { key, ctrlKey, altKey, metaKey, repeat, nativeEvent } = event
            if (key !== 'Enter' || ctrlKey || altKey || metaKey || repeat) return
            if (!nativeEvent.isComposing) send()
          }}
        />
        {/* One button, so that the focus stays while what it does changes. */}
        <button
          type="button"
          className={running ? 'send stop' : 'send'}
          aria-disabled={!running && off}
          aria-describedby={off ? 'chat-reason' : undefined}
          // The second click of a double click must not stop what the first began.
          onClick={(event) => {
            if (event.detail > 1) return
            if (running) chat.stop()
            else send()
            event.currentTarget.parentElement!.querySelector('input')!.focus()
          }}
        >
          {running ? 'Stop' : 'Send'}
        </button>
      </div>
    </div>
  )
}
