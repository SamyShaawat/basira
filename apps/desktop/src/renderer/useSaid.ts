import { useState } from 'react'

/** A message in place of the status, until the status is another one than under it. */
export function useSaid(status: string) {
  const [said, setSaid] = useState<{ text: string; under?: string }>()
  // The status under it is the one of the next render, after what came with the message.
  if (said && said.under === undefined) setSaid({ ...said, under: status })
  else if (said && said.under !== status) setSaid(undefined)
  return [said?.text ?? status, (text: string) => setSaid({ text })] as const
}
