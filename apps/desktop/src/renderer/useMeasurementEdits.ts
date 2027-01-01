// The changes to the kept measurements, with their undo history, and what is said about them.
import { useState } from 'react'
import { change, type History, redo, undo } from '../core/history'
import type { Measurement } from './Drawings'
import { textOf } from './measurementText'
import type { View } from './viewport'

/** The measurements of the open study, in image points, with their undo history, by instance. */
export type Measurements = Record<string, History<Measurement[]>>
const none: History<Measurement[]> = { past: [], now: [], future: [] }

export type Edits = ReturnType<typeof useMeasurementEdits>

export function useMeasurementEdits(
  measurements: Measurements,
  onMeasurements: (change: (all: Measurements) => Measurements) => void,
) {
  /** The colour image on which a region was asked for. */
  const [refused, setRefused] = useState('')
  /** Read out once a measurement is finished, not at each step of its drawing. */
  const [finished, setFinished] = useState('')
  /** Undos and redos so far: each one is read out, also when its word is the last one again. */
  const [steps, setSteps] = useState(0)
  /** The image whose new measurement, or refusal, keeps the line until the pointer moves. */
  const [held, setHeld] = useState('')

  /** Adds a finished measurement; one without a value, for lack of size, is not added. */
  function add(instance: string, measurement: Measurement, view: View) {
    const text = textOf(measurement, view)
    if (!text) return
    onMeasurements((all) => {
      const history = all[instance] ?? none
      return { ...all, [instance]: change(history, [...history.now, { ...measurement, note: text.note }]) }
    })
    setFinished(text.line)
    setHeld(instance)
  }
  /** Removes the measurements of an image that has some. */
  function clear(instance: string) {
    onMeasurements((all) => ({ ...all, [instance]: change(all[instance]!, []) }))
    setFinished('')
    setRefused('')
  }
  /** Undo or redo on an image. */
  function step(way: typeof undo, instance: string) {
    const history = measurements[instance]
    const next = history && way(history)
    if (!next || next === history) return
    onMeasurements((all) => ({ ...all, [instance]: next }))
    // A measurement that is back by redo is shown as a new one; otherwise the line's usual rules.
    setHeld(way === redo && next.now.length > history.now.length ? instance : '')
    setRefused('')
    setFinished(way === undo ? 'Undone' : 'Redone')
    setSteps((n) => n + 1)
  }

  return { refused, setRefused, finished, setFinished, steps, held, setHeld, add, clear, step }
}
