// What a model is asked, on this PC or at a cloud provider: a test, one picture of an analysis,
// a question of the chat or a summary. There is one answer at a time, over all of them. The words around what
// the user typed are constants of core; the page never sends one (ADR 0020).
import {
  type AnalysisRequest,
  type Depth,
  depths,
  MAX_CONTEXT,
  picture,
  prompt,
  sizePrompt,
  validField,
  withFindings,
} from '../core/analysis'
import { type ChatRequest, chatRules, MAX_QUESTION, MAX_TURNS } from '../core/chat'
import { localName } from '../core/local-models'
import {
  MAX_DESCRIPTION,
  MAX_SERIES,
  type PlanRequest,
  planMessages,
} from '../core/plan'
import { patientOrNone, withPatient } from '../core/patient'
import { readChoice } from '../core/endpoint'
import { cloudChoice, type RemoteId } from '../core/providers'
import { languages, limits, within } from '../core/settings'
import {
  contextSize,
  MAX_MEASUREMENT_LINES,
  MAX_NOTES,
  MAX_OBSERVATION_TEXT,
  MEASUREMENT_SENT,
  SLIDE_LABEL,
  type SummaryRequest,
  summaryMessages,
} from '../core/summary'
import { answering, type Models, type Result, type Where } from './answering'

/** An answer of a model, in characters. A longer one is cut off there. */
export const MAX_ANSWER = 64 * 1024
/** All that a test sends: nothing of a study. */
const TEST = 'Reply with one short sentence to say that you are ready.'
/** A provider's model may think before it answers, and that counts as part of the answer. */
const TEST_TOKENS = { local: 200, cloud: 1024 }
/** The first answer of an analysis with approximate sizes: a short list. Never above Max tokens. */
const SIZE_TOKENS = { local: 256, cloud: 1024 }

export type Message = {
  role: 'system' | 'user' | 'assistant'
  content: string
  /** Pictures as base64. */
  images?: string[]
}
export type Options = {
  tokens: number
  signal: AbortSignal
  /** The answer so far. */
  onText: (text: string) => void
}

/** The one switch of ADR 0020: false, and nothing of a study goes to a cloud provider. */
const CLOUD_RECEIVES_STUDIES = true

/** A model on this PC by its name, one of the user's own server, or one of a cloud provider. */
const chosen = (provider: unknown, model: unknown) =>
  provider === undefined
    ? localName(model)
    : provider === 'custom'
      ? !!readChoice(model)
      : CLOUD_RECEIVES_STUDIES && cloudChoice(provider, model)

/** Whether the page asked for one picture, and nothing else, in the ways there are. */
export function analysisRequest(value: unknown): value is AnalysisRequest {
  if (typeof value !== 'object' || value === null) return false
  const { provider, model, image, depth, tokens, context, patient, measure, field, ...rest } =
    value as Record<string, unknown>
  return (
    !Object.keys(rest).length &&
    patientOrNone(patient) &&
    (measure === undefined || measure === true) &&
    (field === undefined || (measure === true && validField(field))) &&
    chosen(provider, model) &&
    picture(image) &&
    typeof depth === 'string' &&
    Object.hasOwn(depths, depth) &&
    within(tokens, limits.tokens) &&
    typeof context === 'string' &&
    context.length <= MAX_CONTEXT
  )
}

/** Whether the page asked for one answer, and nothing else: a question after alternating turns. */
export function chatRequest(value: unknown): value is ChatRequest {
  if (typeof value !== 'object' || value === null) return false
  const { provider, model, turns, image, depth, tokens, patient, ...rest } = value as Record<
    string,
    unknown
  >
  return (
    !Object.keys(rest).length &&
    patientOrNone(patient) &&
    chosen(provider, model) &&
    Array.isArray(turns) &&
    turns.length <= MAX_TURNS &&
    // A question first and last, so an odd number of them.
    turns.length % 2 === 1 &&
    turns.every((turn: unknown, i) => {
      if (typeof turn !== 'object' || turn === null) return false
      const { role, text, ...rest } = turn as Record<string, unknown>
      return (
        !Object.keys(rest).length &&
        role === (i % 2 ? 'assistant' : 'user') &&
        typeof text === 'string' &&
        !!text.trim() &&
        text.length <= (i % 2 ? MAX_ANSWER : MAX_QUESTION)
      )
    }) &&
    (image === undefined || picture(image)) &&
    typeof depth === 'string' &&
    Object.hasOwn(depths, depth) &&
    within(tokens, limits.tokens)
  )
}

/** Whether the page asked for one summary of notes and measurements, and nothing else. */
export function summaryRequest(value: unknown): value is SummaryRequest {
  if (typeof value !== 'object' || value === null) return false
  const { provider, model, observations, measurements, language, depth, tokens, context, patient, ...rest } =
    value as Record<string, unknown>
  let total = 0
  return (
    !Object.keys(rest).length &&
    patientOrNone(patient) &&
    chosen(provider, model) &&
    Array.isArray(observations) &&
    observations.length > 0 &&
    observations.length <= MAX_NOTES &&
    observations.every((note: unknown) => {
      if (typeof note !== 'object' || note === null) return false
      const { label, text, ...rest } = note as Record<string, unknown>
      return (
        !Object.keys(rest).length &&
        typeof label === 'string' &&
        SLIDE_LABEL.test(label) &&
        typeof text === 'string' &&
        (total += text.length) <= MAX_OBSERVATION_TEXT
      )
    }) &&
    Array.isArray(measurements) &&
    measurements.length <= MAX_MEASUREMENT_LINES &&
    measurements.every((line) => typeof line === 'string' && MEASUREMENT_SENT.test(line)) &&
    typeof language === 'string' &&
    Object.hasOwn(languages, language) &&
    typeof depth === 'string' &&
    Object.hasOwn(depths, depth) &&
    within(tokens, limits.tokens) &&
    typeof context === 'string' &&
    context.length <= MAX_CONTEXT
  )
}

/** Whether the page asked a model to choose from a list of series, and nothing else. */
export function planRequest(value: unknown): value is PlanRequest {
  if (typeof value !== 'object' || value === null) return false
  const { provider, model, series, depth, tokens, ...rest } = value as Record<string, unknown>
  return (
    !Object.keys(rest).length &&
    chosen(provider, model) &&
    Array.isArray(series) &&
    series.length > 0 &&
    series.length <= MAX_SERIES &&
    series.every((one: unknown) => {
      if (typeof one !== 'object' || one === null) return false
      const { modality, description, images, ...rest } = one as Record<string, unknown>
      return (
        !Object.keys(rest).length &&
        typeof modality === 'string' &&
        modality.length <= 16 &&
        typeof description === 'string' &&
        description.length <= MAX_DESCRIPTION &&
        Number.isSafeInteger(images) &&
        (images as number) > 0
      )
    }) &&
    typeof depth === 'string' &&
    Object.hasOwn(depths, depth) &&
    within(tokens, limits.tokens)
  )
}

type Listeners = {
  /** A test's answer so far, a few times a second, as are the two below. */
  wrote: (text: string) => void
  /** How long an analysis's answer is. */
  counted: (written: number) => void
  /** A chat's answer so far. */
  answered: (text: string) => void
}

export function assistant(models: Models, listeners: Partial<Listeners> = {}) {
  const none = () => {}
  const { wrote = none, counted = none, answered = none } = listeners

  const { job, request, talk, stop } = answering(models)

  /**
   * The most tokens of one answer. Depth bounds it on this PC only: a provider's model thinks
   * within the same number, and a short one would leave nothing for the answer.
   */
  const most = ({ provider }: Where, depth: Depth, tokens: number) =>
    provider ? tokens : Math.min(tokens, depths[depth].tokens)

  const base64 = (image: Uint8Array) => Buffer.from(image).toString('base64')

  return {
    async test(model: string, provider?: RemoteId) {
      const start = Date.now()
      const messages: Message[] = [{ role: 'user', content: TEST }]
      const options = provider
        ? { tokens: TEST_TOKENS.cloud, depth: 'fast' as const }
        : { tokens: TEST_TOKENS.local }
      const answer = await talk('test', { provider, model }, messages, options, wrote)
      if (answer.state !== 'done') return answer
      return { ...answer, seconds: (Date.now() - start) / 1000 }
    },

    stopTest: (): void => stop('test'),

    /** One picture, with the fixed words and the notes of the user: nothing else of the study but
     * the patient's details if the user ticked their box. The same holds for the two below. */
    analyze(asked: AnalysisRequest): Promise<Result> {
      const { provider, image, depth, tokens, context, patient, measure, field } = asked
      const pictured = ([rules, ask]: Message[]) => [rules!, { ...ask!, images: [base64(image)] }]
      return job('analysis', async (mine) => {
        let messages = prompt(context)
        /** The characters of the answers before the one that is being written. */
        let before = 0
        const tell = (text: string) => counted(before + text.length)
        if (measure) {
          // Neither a thinking local model nor much of the token limit: only a short list is asked.
          const first = await request(
            mine,
            asked,
            pictured(sizePrompt(field)),
            provider
              ? { depth: 'fast', tokens: Math.min(tokens, SIZE_TOKENS.cloud) }
              : { tokens: Math.min(tokens, SIZE_TOKENS.local) },
            tell,
          )
          if (first.state !== 'done') return first
          before = first.text.length
          messages = withFindings(messages, first.text)
        }
        return request(
          mine,
          asked,
          pictured(withPatient(messages, patient)),
          { depth, tokens: most(asked, depth, tokens) },
          tell,
        )
      })
    },

    stopAnalysis: (): void => stop('analysis'),

    /** The typed questions and their answers, with the fixed words: nothing else of the study. */
    answer(request: ChatRequest): Promise<Result> {
      const { turns, image, depth, tokens, patient } = request
      const messages: Message[] = withPatient<Message>([
        { role: 'system', content: chatRules(!!image) },
        ...turns.map(({ role, text }) => ({ role, content: text })),
      ], patient)
      // With the last question only: an earlier picture is never sent again.
      if (image) messages.at(-1)!.images = [base64(image)]
      const options = { depth, tokens: most(request, depth, tokens) }
      return talk('chat', request, messages, options, answered)
    },

    stopChat: (): void => stop('chat'),

    /** The notes and measurements of the page, with the fixed words: no picture and no header. */
    summarize(request: SummaryRequest): Promise<Result> {
      const { depth } = request
      const messages = withPatient(summaryMessages(request), request.patient)
      const tokens = most(request, depth, request.tokens)
      const room = contextSize(messages, tokens)
      return talk('summary', request, messages, { depth, tokens, room }, () => {})
    },

    stopSummary: (): void => stop('summary'),

    /** The list of series, with the fixed words: no picture, and never the patient's details. */
    plan(request: PlanRequest): Promise<Result> {
      const { depth } = request
      const messages = planMessages(request)
      const tokens = most(request, depth, request.tokens)
      const room = contextSize(messages, tokens)
      return talk('plan', request, messages, { depth, tokens, room }, () => {})
    },

    stopPlan: (): void => stop('plan'),
  }
}
