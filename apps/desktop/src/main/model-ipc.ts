import { app, session, shell, type BrowserWindow } from 'electron'
import type { AnalysisRequest } from '../core/analysis'
import type { ChatRequest } from '../core/chat'
import { readChoice } from '../core/endpoint'
import { catalogue, localName, OLLAMA_DOWNLOAD } from '../core/local-models'
import type { PlanRequest } from '../core/plan'
import { cloudChoice, type RemoteId } from '../core/providers'
import type { SummaryRequest } from '../core/summary'
import { channels } from '../shared/ipc'
import { analysisRequest, assistant, chatRequest, planRequest, summaryRequest } from './assistant'
import type { cloud } from './cloud'
import type { custom } from './custom'
import { type Handle, none, one } from './ipc'
import type { Fetch } from './key-test'
import { ollama } from './ollama'

/** The models on this PC, and what any model is asked for: test, analyze, chat, summary, plan. */
export function modelIpc(
  handle: Handle,
  fetch: Fetch,
  provider: ReturnType<typeof cloud>,
  own: ReturnType<typeof custom>,
  appWindow: () => BrowserWindow | undefined,
): void {
  const send = (channel: string, value: unknown) =>
    appWindow()?.webContents.send(channel, value)
  const local = ollama(fetch, { changed: (download) => send(channels.localProgress, download) })
  const models = assistant({
    local: local.chat,
    cloud: (id, model, messages, options) =>
      id === 'custom'
        ? own(model, messages, options)
        : provider(id, model, messages, options),
  }, {
    wrote: (text) => send(channels.localTestText, text),
    counted: (written) => send(channels.localAnalyzeText, written),
    answered: (text) => send(channels.localChatText, text),
  })
  stopWithPage(models)
  localModelIpc(handle, local)
  assistantIpc(handle, models)
}

function stopWithPage(models: ReturnType<typeof assistant>): void {
  const stop = () => {
    models.stopTest()
    models.stopAnalysis()
    models.stopChat()
    models.stopSummary()
    models.stopPlan()
  }
  // A test, an analysis, a chat and a summary end with their page: closed, or loaded again.
  app.on('web-contents-created', (_event, contents) => {
    // Not with the page of a PDF that is being printed.
    if (contents.session !== session.defaultSession) return
    contents.on('did-start-navigation', ({ isMainFrame, isSameDocument }) => {
      if (isMainFrame && !isSameDocument) stop()
    })
    contents.on('destroyed', stop)
  })
}

function localModelIpc(handle: Handle, local: ReturnType<typeof ollama>): void {
  handle(channels.localList, none, () => local.list())
  handle(channels.localCheck, one(localName), (name) => local.check(name as string))
  // Only the models Basira names can be downloaded.
  handle(
    channels.localDownload,
    one((id) => catalogue.some((model) => model.id === id)),
    (id) => local.download(id as string),
  )
  handle(channels.localCancel, none, () => local.cancel())
  handle(channels.localState, none, () => local.state())
  // A fixed address: the page cannot make the system open another one.
  handle(channels.localGet, none, () => shell.openExternal(OLLAMA_DOWNLOAD))
}

function assistantIpc(handle: Handle, models: ReturnType<typeof assistant>): void {
  // The page names the model, and the provider of a cloud one: what is sent is main's own.
  handle(
    channels.localTest,
    ([name, ...rest]) =>
      !rest.length
        ? localName(name)
        : rest.length === 1 &&
          (rest[0] === 'custom' ? !!readChoice(name) : cloudChoice(rest[0], name)),
    (name, provider) => models.test(name as string, provider as RemoteId | undefined),
  )
  handle(channels.localStopTest, none, () => models.stopTest())
  // One picture and the user's notes: the words around them are main's own.
  handle(
    channels.localAnalyze,
    one(analysisRequest),
    (request) => models.analyze(request as AnalysisRequest),
  )
  handle(channels.localStopAnalyze, none, () => models.stopAnalysis())
  // The typed questions, their answers and at most one picture: the rules are main's own.
  handle(channels.localChat, one(chatRequest), (request) => models.answer(request as ChatRequest))
  handle(channels.localStopChat, none, () => models.stopChat())
  // The notes of an analysis and measurements in a fixed form: the rules are main's own.
  handle(
    channels.localSummary,
    one(summaryRequest),
    (request) => models.summarize(request as SummaryRequest),
  )
  handle(channels.localStopSummary, none, () => models.stopSummary())
  // The list of series: the rules are main's own.
  handle(channels.localPlan, one(planRequest), (request) => models.plan(request as PlanRequest))
  handle(channels.localStopPlan, none, () => models.stopPlan())
}
