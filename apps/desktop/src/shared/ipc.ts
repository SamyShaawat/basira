// What main, preload and renderer agree on. No Electron or Node here.
import type { AnalysisRequest } from '../core/analysis'
import type { ChatRequest } from '../core/chat'
import type { Models, RemoteId } from '../core/providers'
import type { ExportRequest, ExportResult, PrintRequest, PrintResult } from '../core/report'
import type { PlanRequest } from '../core/plan'
import type { SummaryRequest } from '../core/summary'

export const channels = {
  serverStatus: 'server:status',
  exit: 'app:exit',
  openCompanyPage: 'app:open-company-page',
  openFolder: 'study:open-folder',
  openDropped: 'study:open-dropped',
  openDicomdir: 'study:open-dicomdir',
  openSamples: 'study:open-samples',
  cancelOpen: 'study:cancel',
  closeStudy: 'study:close',
  recent: 'study:recent',
  openRecent: 'study:open-recent',
  clearRecent: 'study:clear-recent',
  progress: 'study:progress',
  providerKeys: 'providers:keys',
  saveKey: 'providers:save',
  removeKey: 'providers:remove',
  testKey: 'providers:test',
  providerModels: 'providers:models',
  localList: 'local:list',
  localCheck: 'local:check',
  localDownload: 'local:download',
  localCancel: 'local:cancel',
  localState: 'local:state',
  localProgress: 'local:progress',
  localGet: 'local:get',
  localTest: 'local:test',
  localStopTest: 'local:stop-test',
  localTestText: 'local:test-text',
  localAnalyze: 'local:analyze',
  localStopAnalyze: 'local:stop-analyze',
  localAnalyzeText: 'local:analyze-text',
  localChat: 'local:chat',
  localStopChat: 'local:stop-chat',
  localChatText: 'local:chat-text',
  localSummary: 'local:summary',
  localStopSummary: 'local:stop-summary',
  localPlan: 'local:plan',
  localStopPlan: 'local:stop-plan',
  signInState: 'sign-in:state',
  signInChanged: 'sign-in:changed',
  signIn: 'sign-in:start',
  cancelSignIn: 'sign-in:cancel',
  reopenSignIn: 'sign-in:reopen',
  signOut: 'sign-in:sign-out',
  workSignedOut: 'sign-in:work-signed-out',
  exportSummary: 'summary:export',
  printSummary: 'summary:print',
} as const

export const roles = ['clinician', 'administrator', 'auditor'] as const
export type Role = (typeof roles)[number]
export type User = { name: string; roles: Role[] }
/** What the page knows of the sign-in. 'off': no institute server is set up. No token is here. */
export type SignInState =
  | { state: 'off' | 'signed-out' | 'locked' }
  | ({ state: 'signed-in' } & User)
export type SignInOutcome =
  | 'signed-in'
  | 'cancelled'
  | 'timeout'
  | 'unreachable'
  | 'no-browser'
  | 'refused'
  | 'no-role'

export type ServerStatus =
  | { state: 'ok'; version: string }
  | { state: 'unreachable' }
  | { state: 'not-configured' }

/** 'memory': the key could not be sealed, so it is kept until the application closes. */
export type KeySave = 'stored' | 'memory' | 'failed'
export type KeyTest = 'works' | 'refused' | 'limit' | 'error' | 'offline' | 'no-key' | 'workspace' | 'no-list'
/** Which providers have a key, never the keys. */
export type KeyList = { keys: RemoteId[]; memory: boolean }

/** The models of the user's Ollama. `cloud` counts those left out because they run elsewhere. */
export type LocalList =
  | { state: 'offline' | 'error' }
  | { state: 'running'; models: { name: string; size: number }[]; cloud: number }
/** Whether a model may be used. */
export type LocalCheck = 'ok' | 'cloud' | 'no-images' | 'missing' | 'offline' | 'error'
/** The one download there can be: bytes, and bytes a second. Null when there is none. */
export type LocalDownload =
  | null
  | { model: string; state: 'running'; done: number; total: number; speed: number }
  | { model: string; state: 'failed' }

/** What one answer of a model ends with. `cut`: it was cut off at its limit. */
export type Answer<Reason> =
  | { state: 'done'; text: string; cut: boolean }
  | { state: 'stopped' }
  | { state: 'failed'; reason: Reason }
export type LocalAnswer = Answer<Exclude<LocalCheck, 'ok'>>
/** Why a cloud provider did not answer. `declined`: by its safety rules. */
export type CloudFailure =
  | 'no-key'
  | 'refused'
  | 'limit'
  | 'unavailable'
  | 'too-large'
  | 'overloaded'
  | 'declined'
  | 'offline'
  | 'error'
export type CloudAnswer = Answer<CloudFailure>
/** Of a model on this PC or at a provider. */
export type ModelAnswer = LocalAnswer | CloudAnswer

/** What a test of a model ends with: an answer, and how long it took. */
export type LocalTest =
  | (Extract<ModelAnswer, { state: 'done' }> & { seconds: number })
  | Exclude<ModelAnswer, { state: 'done' }>

// The page sees ids, never paths.
export type Series = {
  id: string
  description: string
  modality: string
  /** The images may have text drawn into them, such as a name. */
  burned: boolean
  instances: string[]
}
export type Study = {
  id: string
  description: string
  patient: string
  /** Shown nowhere; sent only when the box in Settings is ticked. */
  patientId: string
  birth: string
  date: string
  series: Series[]
}

export type SkipReason =
  | 'not-dicom'
  | 'no-image'
  | 'unreadable'
  | 'no-ids'
  | 'duplicate'
  | 'deflated'
  | 'too-large'
  | 'too-deep'
  | 'link'
  | 'special'
  /** A DICOMDIR reference that leaves the media folder, or names no file that is there. */
  | 'outside'
  | 'missing'
/** A file name without its folder, and why it was not opened. */
export type Skip = { name: string; reason: SkipReason }

/** A folder or media set opened in this session. The path stays in main. */
export type RecentEntry = { id: string; name: string; kind: 'folder' | 'disc' }

export type OpenResult =
  | { state: 'cancelled' }
  /** 'unreadable': the chosen folder cannot be read. 'stopped': the reading process ended. */
  | { state: 'failed'; reason: 'unreadable' | 'stopped' | 'not-dicomdir' }
  /** With `opened` 0 there are no studies, and the study that was open stays. */
  | {
      state: 'done'
      studies: Study[]
      opened: number
      skipped: Skip[]
      skippedTotal: number
      truncated: boolean
      /** The bundled sample studies, not files of the user. */
      sample?: true
    }

export type Bridge = {
  serverStatus(): Promise<ServerStatus>
  exit(): Promise<void>
  openFolder(): Promise<OpenResult>
  openDropped(files: File[]): Promise<OpenResult>
  openDicomdir(): Promise<OpenResult>
  openSamples(): Promise<OpenResult>
  cancelOpen(): Promise<void>
  closeStudy(): Promise<void>
  /** Newest first. */
  recent(): Promise<RecentEntry[]>
  openRecent(id: string): Promise<OpenResult>
  clearRecent(): Promise<void>
  /** Calls back with the number of files read; returns the unsubscribe function. */
  onProgress(listener: (files: number) => void): () => void
  /** With a choice of the Custom provider, 'custom' is listed if the stored key is for its server. */
  providerKeys(choice?: string): Promise<KeyList>
  /** The key of 'custom' is bound to the server of `choice` (endpoint.ts). */
  saveKey(provider: RemoteId, key: string, choice?: string): Promise<KeySave>
  removeKey(provider: RemoteId): Promise<boolean>
  /** Tests the given key, or without one the stored key. */
  testKey(provider: RemoteId, key?: string, choice?: string): Promise<KeyTest>
  /**
   * The exact model id of each line, as last known. With `refresh`, lists older than a day are
   * fetched first, for the providers with a stored key.
   */
  providerModels(refresh: boolean): Promise<Models>
  localList(): Promise<LocalList>
  localCheck(name: string): Promise<LocalCheck>
  /** Starts downloading a model of the catalogue; false while another one is downloading. */
  localDownload(id: string): Promise<boolean>
  localCancel(): Promise<void>
  localState(): Promise<LocalDownload>
  /** Calls back when the download changes; returns the unsubscribe function. */
  onLocalProgress(listener: (download: LocalDownload) => void): () => void
  /** Opens Ollama's download page in the system's browser. */
  localGet(): Promise<void>
  /**
   * Sends the model one short message with nothing of a study; refused while an answer is written.
   * The calls below serve a cloud provider too, where one is named.
   */
  localTest(name: string, provider?: RemoteId): Promise<LocalTest>
  localStopTest(): Promise<void>
  /** Calls back with the test's answer so far; returns the unsubscribe function. */
  onLocalTestText(listener: (text: string) => void): () => void
  /** Sends the model one picture; refused while another answer is being written. */
  localAnalyze(request: AnalysisRequest): Promise<ModelAnswer>
  localStopAnalyze(): Promise<void>
  /** Calls back with how many characters the answer has so far; returns the unsubscribe function. */
  onLocalAnalyzeText(listener: (written: number) => void): () => void
  /** Sends the model the questions and answers; refused while another answer is written. */
  localChat(request: ChatRequest): Promise<ModelAnswer>
  localStopChat(): Promise<void>
  /** Calls back with the chat's answer so far; returns the unsubscribe function. */
  onLocalChatText(listener: (text: string) => void): () => void
  /** Sends the model the notes of an analysis; refused while another answer is written. */
  localSummary(request: SummaryRequest): Promise<ModelAnswer>
  localStopSummary(): Promise<void>
  /** Sends the model the list of series to choose from; refused while another answer is written. */
  localPlan(request: PlanRequest): Promise<ModelAnswer>
  localStopPlan(): Promise<void>
  signInState(): Promise<SignInState>
  /** Calls back when the state changes, or after a removal; returns the unsubscribe function. */
  onSignInState(listener: (state: SignInState) => void): () => void
  /** Opens the system's browser and answers when sign-in has ended. */
  signIn(): Promise<SignInOutcome>
  cancelSignIn(): Promise<void>
  /** Opens the same sign-in request in the browser again. */
  reopenSignIn(): Promise<void>
  signOut(): Promise<void>
  /** Leaves the lock, signed out. */
  workSignedOut(): Promise<void>
  /** Asks where to save the summary, and saves it there. */
  exportSummary(request: ExportRequest): Promise<ExportResult>
  /** Opens the system's print window with these pages. */
  printSummary(request: PrintRequest): Promise<PrintResult>
  /** Opens the maker's page in the system's browser. */
  openCompanyPage(): Promise<void>
}
