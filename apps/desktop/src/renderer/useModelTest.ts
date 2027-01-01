// The test of the chosen model: its run, its stop and what it says.
import { useEffect, useRef, useState } from 'react'
import type { RemoteId } from '../core/providers'
import type { LocalTest } from '../shared/ipc'
import { why } from './useAnalysis'

export const ASKING = 'Testing the model...'
export const TESTING = `${ASKING} The first answer can take minutes while Ollama loads the model.`
const STOPPED = 'The test was stopped.'

/** `of` is the cloud provider that was asked: its reasons have no words for another. */
type Test = ({ state: 'testing'; text: string } | LocalTest) & { of?: RemoteId }

const short = (text: string) => {
  const letters = Array.from(text.trim())
  return letters.length > 200 ? `${letters.slice(0, 200).join('')}...` : letters.join('')
}

/** What the test of a model has to say. */
function words(test: Test, name: string, provider?: RemoteId): string {
  if (test.state === 'testing') {
    const waiting = provider ? ASKING : TESTING
    return test.text ? `${waiting}\n${test.text}` : waiting
  }
  if (test.state === 'stopped') return STOPPED
  if (test.state === 'failed') return `The test failed: ${why(test, name, provider)}`
  const reply = short(test.text)
  return (
    `The model works (${test.seconds.toFixed(1)} s). ` +
    (reply ? `It replied: ${reply}` : 'It replied with no text.') +
    (test.cut ? ' The reply was cut off.' : '')
  )
}

/** `value` is the chosen model, `of` its provider unless it runs with Ollama on this PC. */
export function useModelTest(
  provider: string,
  value: string,
  of: RemoteId | undefined,
  local: string,
  hasKey: boolean,
) {
  const [test, setTest] = useState<Test>()
  // Counts what makes an awaited answer out of date.
  const asked = useRef(0)
  const testing = test?.state === 'testing'

  useEffect(
    () =>
      window.basira.onLocalTestText((text) =>
        setTest((now) => (now?.state === 'testing' ? { ...now, text } : now)),
      ),
    [],
  )
  // Another provider, model or key, or no study: a test is stopped and its result dropped.
  useEffect(
    () => () => {
      asked.current++
      setTest(undefined)
      void window.basira.localStopTest()
    },
    [provider, value, hasKey],
  )

  /** Starts the test, or stops the one that runs. */
  async function toggle() {
    const mine = ++asked.current
    if (testing) {
      setTest({ state: 'stopped', of })
      return void window.basira.localStopTest()
    }
    setTest({ state: 'testing', text: '', of })
    const result = await window.basira
      .localTest(value, of)
      .catch(() => ({ state: 'failed', reason: 'error' }) as const)
    if (mine === asked.current) setTest({ ...result, of })
  }

  /** What the test says, if there was one. */
  // The old one is still there while the panel is first drawn for another choice.
  const outcome = test && test.of === of ? words(test, local, test.of) : undefined
  return { testing, outcome, toggle }
}
