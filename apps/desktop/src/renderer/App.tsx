import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { type Scope, scopes } from '../core/analysis'
import { catalogue } from '../core/local-models'
import { patientOf } from '../core/patient'
import type { Models, RemoteId } from '../core/providers'
import type { Settings as Values } from '../core/settings'
import type { OpenResult, RecentEntry, Study } from '../shared/ipc'
import { about, AnalyzePanel, type Tab } from './AnalyzePanel'
import {
  AnalyzeQuestion,
  Message,
  ProviderConfiguration,
  Progress,
  ReplaceSummary,
  StudyContext,
  Unsaved,
  type Notice,
} from './Dialog'
import { Divider, type Widths } from './Divider'
import { Help, type HelpPage } from './Help'
import { LocalModels } from './LocalModels'
import { Menu, type Entry, type Open } from './Menu'
import { NOTICE } from './notice'
import { cloudModels, ownModels, needsKey } from './Providers'
import { menuLetter, shortcut } from './shortcut'
import { StartPage } from './StartPage'
import { SummaryWindow } from './SummaryWindow'
import { SeriesPanel } from './SeriesPanel'
import { Settings } from './Settings'
import { keep, settings } from './stored'
import { Shortcuts } from './Shortcuts'
import { useTheme } from './theme'
import { tip, Tooltip } from './Tooltip'
import { Tour, TOUR_ENDED } from './Tour'
import { burned, targets, useAnalysis } from './useAnalysis'
import { useChat } from './useChat'
import { PlanError, PLANNING, PlanQuestion, usePlanner } from './usePlanner'
import { useSummary } from './useSummary'
import { type Measurements, type Tool, Viewer } from './Viewer'
import { dropImages } from './viewportLoader'
import type { Voi } from './viewport'
import { Welcome } from './Welcome'

// The dev server reloads the page after some changes: that is not a close, and nothing is asked.
let reloading = false
import.meta.hot?.on('vite:beforeFullReload', () => void (reloading = true))

const reloaded = () =>
  performance.getEntriesByType('navigation').some((entry) => (entry as PerformanceNavigationTiming).type === 'reload')

const panelControls = () => [
  ...document.querySelectorAll<HTMLElement>('#ai-panel :is(button, input, select, [tabindex])'),
]

export function App() {
  const [theme, setTheme] = useTheme()
  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark')
  const [saved, setSaved] = useState(settings)
  const [showSettings, setShowSettings] = useState(false)
  const [showLocal, setShowLocal] = useState(false)
  /** Why the analysis that was asked for did not start, while the dialog says so. */
  const [refused, setRefused] = useState<string>()
  const [open, setOpen] = useState<Open>(null)
  // The one tab stop of the menu bar.
  const [current, setCurrent] = useState(0)
  const [studies, setStudies] = useState<Study[]>([])
  const [selected, setSelected] = useState('')
  const [onStart, setOnStart] = useState(false)
  // Files read so far, while files are being read; the sample studies report no count.
  const [reading, setReading] = useState<number | 'samples' | null>(null)
  // The open study is the bundled samples.
  const [sample, setSample] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [showKeys, setShowKeys] = useState(false)
  const [help, setHelp] = useState<HelpPage>()
  // Once at each start: not again when the page is only reloaded.
  const [welcome, setWelcome] = useState(() => !saved.toured && !reloaded())
  // Kept while a study is open, also on the start page.
  const [tool, setTool] = useState<Tool>('Select')
  // Of the side panels, for this session.
  const [widths, setWidths] = useState<Widths>({})
  // In memory only, and gone with their study.
  const [measurements, setMeasurements] = useState<Measurements>({})
  const [recents, setRecents] = useState<RecentEntry[]>([])
  const busy = useRef(false)
  const analysis = useAnalysis()
  const { run } = analysis
  const running = run?.state === 'running'
  const chat = useChat()
  const writer = useSummary()
  const planner = usePlanner()
  // What to analyze and the notes for it are not stored, and go with their study.
  const [scope, setScope] = useState<Scope>('sample')
  const [context, setContext] = useState('')
  const [showContext, setShowContext] = useState(false)
  const [tab, setTab] = useState<Tab>('Analyze')
  /** An image the viewer is to go to. */
  const [goto, setGoto] = useState<string>()
  /** The image on the screen and the window chosen for its series. */
  const screen = useRef<{ index: number; voi?: Voi }>({ index: 0 })
  // A study was just opened: the image area takes the focus, once no dialog is in the way.
  // State, not a ref: a late effect of the progress dialog's render must not see it.
  const [toImage, setToImage] = useState(false)
  // "Auto-analyze on open": the question about the study that was just opened is still to come.
  const [offer, setOffer] = useState(false)
  const [touring, setTouring] = useState(false)
  /** What the tour puts back at its end. */
  const beforeTour = useRef<{
    focus: HTMLElement | null
    /** Its place in the Analyze panel, or -1. */
    inPanel: number
    onStart: boolean
    tab: Tab
  }>(undefined)
  const [afterTour, setAfterTour] = useState(false)
  /** The status under the tour that has just ended: its message stays until the next one. */
  const [toured, setToured] = useState<string>()

  const study = studies.find((s) => s.series.some((x) => x.id === selected))
  const series = study?.series.find((x) => x.id === selected)
  const images = series?.instances.length ?? 0

  /** Which providers have a key, and the exact model of each line. Neither asks a provider. */
  const [keys, setKeys] = useState<RemoteId[]>()
  const [models, setModels] = useState<Models>()
  const readModels = () => void window.basira.providerModels(false).then(setModels)
  // Also after Settings, which can save or remove a key. With Ollama no key is looked at.
  const cloud =
    saved.provider === 'ollama' || saved.provider === 'custom' ? undefined : saved.provider
  const own = saved.provider === 'custom'
  useEffect(() => {
    if (showSettings || !cloud) return
    readModels()
    void window.basira.providerKeys().then(({ keys }) => setKeys(keys))
  }, [showSettings, cloud])

  const chosen = own
    ? ownModels(saved)
    : cloud && cloudModels(cloud, saved.models, saved.custom, models)
  const modelLabel = !chosen
    ? (catalogue.find(({ id }) => id === saved.local)?.name ?? saved.local)
    : (!own && keys && !keys.includes(cloud!) ? 'Needs key · ' : '') + chosen.name
  const hasKey = !!cloud && !!keys?.includes(cloud)
  // As the recorded tooltip is built: the provider, the panel's note, what a click does.
  const modelTip = `${own ? 'Custom' : (chosen?.provider.name ?? 'Ollama')}: ${about(chosen?.provider.name, hasKey, own, chosen && 'away' in chosen ? chosen.away : undefined)} Click to change the model.`
  const refusal = own
    ? chosen!.value
      ? undefined
      : 'Please add a custom model in Settings first.'
    : chosen && keys && !hasKey
      ? needsKey(chosen.provider.name)
      : undefined
  /** Where the images go, for the questions before a start. */
  const to = {
    provider: chosen?.provider.id,
    model: modelLabel,
    away: chosen && 'away' in chosen ? chosen.away : undefined,
    measure: saved.measure,
  }
  /** The patient's details, if the user ticked their box: of the study that holds the image. */
  const patientFor = (instance: string) => {
    const of = studies.find((one) => one.series.some((x) => x.instances.includes(instance)))
    return saved.patient && of ? { patient: patientOf(of) } : {}
  }
  /** What answers: a model on this PC, or a provider and its chosen line. */
  const asks = () => ({
    ...(chosen ? { provider: chosen.provider.id, model: chosen.value } : { model: saved.local }),
    depth: saved.depth,
    tokens: saved.tokens,
  })

  /** Stored at once: the panel and Local models have no Save. */
  function choose(change: Partial<Values>) {
    const next = { ...saved, ...change }
    keep(next)
    setSaved(next)
  }

  /** Finished measurements of all images of the open study, and the observations: what closing
   * it would lose, and a run that is still writing. */
  const measured = Object.values(measurements).reduce((sum, history) => sum + history.now.length, 0)
  const observed = run?.observations.length ?? 0
  const questions = chat.exchanges.length
  const summary = !!writer.summary && !writer.summary.exported
  const unsaved = measured > 0 || observed > 0 || running || questions > 0 || summary
  /** What waits for the answer to the question about them. */
  const [asked, setAsked] = useState<() => void>()
  // A read that was running has replaced the study: nothing is left to ask about.
  if (asked && !unsaved) setAsked(undefined)
  /** One question at a time: while it is open, another action is dropped. */
  const ask = (action: () => void) => setAsked((open) => open ?? action)
  const guard = (action: () => void) => (unsaved ? ask(action) : action())

  // Closing the window, Exit and quitting all unload the page; Electron then keeps the window.
  const leaving = useRef(false)
  useEffect(() => {
    if (!unsaved) return
    function stay(event: BeforeUnloadEvent) {
      if (leaving.current || reloading) return
      event.preventDefault()
      ask(() => {
        leaving.current = true
        void window.basira.exit()
      })
    }
    addEventListener('beforeunload', stay)
    return () => removeEventListener('beforeunload', stay)
  }, [unsaved])

  useEffect(
    () => window.basira.onProgress((files) => busy.current && setReading(files)),
    [],
  )

  // The list is main's: asked for on load and after each open.
  const listRecent = () => void window.basira.recent().then(setRecents)
  useEffect(listRecent, [])

  /** Every way of opening a study comes through here. */
  function load(
    call: () => Promise<OpenResult>,
    waiting: 'samples' | null = null,
    then?: () => void,
  ) {
    // Asked before the file dialog or the reading; while one runs, another is not taken.
    if (!busy.current) guard(() => void read(call, waiting, then))
  }

  async function read(
    call: () => Promise<OpenResult>,
    waiting: 'samples' | null,
    then?: () => void,
  ) {
    busy.current = true
    setNotice(null)
    setReading(waiting)
    let result: OpenResult
    try {
      result = await call()
    } catch {
      result = { state: 'failed', reason: 'stopped' }
    }
    busy.current = false
    setReading(null)
    listRecent()
    if (result.state === 'cancelled') return
    if (result.state === 'failed') return setNotice(result)
    if (result.opened) {
      dropImages()
      setMeasurements({})
      resetAnalysis()
      setStudies(result.studies)
      setSample(!!result.sample)
      // The samples open on the series with the most images, files on the first one.
      const [first, ...rest] = result.studies[0]!.series
      const longest = rest.reduce((a, b) => (b.instances.length > a.instances.length ? b : a), first!)
      setSelected(result.sample ? longest.id : first!.id)
      setOnStart(false)
      setToImage(true)
      // The study that the tour opens for itself brings no question, and ends one that is still
      // to come: the user asked for a tour.
      setOffer(!then && saved.auto)
      then?.()
    }
    if (!result.opened || result.skippedTotal || result.truncated) setNotice(result)
  }
  const openFolder = () => load(() => window.basira.openFolder())
  const openDicomdir = () => load(() => window.basira.openDicomdir())
  const openSamples = () => load(() => window.basira.openSamples(), 'samples')

  /** Over the open study, else over the samples, which are opened first. Not during an open. */
  function startTour() {
    if (busy.current) return
    const focus = document.activeElement as HTMLElement | null
    const inPanel = panelControls().indexOf(focus!)
    beforeTour.current = { focus, inPanel, onStart: !!series && onStart, tab: series ? tab : 'Analyze' }
    if (!series) return load(() => window.basira.openSamples(), 'samples', () => setTouring(true))
    setOnStart(false)
    setTouring(true)
  }

  /** Finished or skipped: either way it was seen. */
  function endTour() {
    const { onStart, tab } = beforeTour.current!
    setTouring(false)
    choose({ toured: true })
    setTab(tab)
    if (onStart) setOnStart(true)
    setToured(status)
    setAfterTour(true)
  }

  // Once the dialog has gone. A button of the start page, and what another tab of the panel
  // held, are new ones after the tour.
  useEffect(() => {
    if (!afterTour) return
    setAfterTour(false)
    const { focus, inPanel } = beforeTour.current!
    const to = focus?.isConnected
      ? focus
      : (panelControls()[inPanel] ?? document.querySelector<HTMLElement>('.start .primary, .image'))
    to?.focus()
  }, [afterTour])

  const closeStudy = () => guard(discardStudy)

  function discardStudy() {
    void window.basira.closeStudy()
    dropImages()
    setStudies([])
    setSelected('')
    setOnStart(false)
    setTool('Select')
    setMeasurements({})
    resetAnalysis()
  }

  /** The observations, the run and the notes end with their study. */
  function resetAnalysis() {
    analysis.reset()
    chat.reset()
    writer.reset()
    planner.reset()
    setReplacing(false)
    setScope('sample')
    setContext('')
    setShowContext(false)
    setTab('Analyze')
    setGoto(undefined)
  }

  useEffect(() => {
    analysis.seen()
    chat.seen()
    writer.seen()
  }, [selected])

  /** From the viewer, one run at a time. */
  const canAnalyze = !!series && !onStart && !running && !planner.running && !chat.running && !writer.running

  /** Why the notes of an analysis cannot go to a model now. */
  const noSummary = !observed
    ? 'Analyze at least one image first.'
    : running || planner.running
      ? 'An analysis is running. Create summary works when it ends.'
      : chat.running
        ? 'An answer is being written in Chat. Create summary works when it ends.'
        : undefined
  const canSummarize = !!series && !onStart && !noSummary && !writer.running

  /** The question before changes to a summary are replaced is open. */
  const [replacing, setReplacing] = useState(false)

  function createSummary() {
    if (refusal) return setRefused(refusal)
    setTab('Summary')
    const { summary: kept } = writer
    if (kept?.edited && !kept.exported) return setReplacing(true)
    writeSummary()
  }

  function writeSummary() {
    setReplacing(false)
    chat.seen()
    void writer.create({
      observations: run!.observations,
      series: studies.flatMap((one) => one.series),
      measurements,
      settings: saved,
      ...asks(),
      context,
      ...patientFor(run!.observations[0]!.instance),
    })
  }

  /** "Use content-aware scoring" counts for the quick sample of representative slices only. */
  const skips = (chosen: Scope) =>
    (chosen === 'sample' || chosen === 'ai') && saved.sample && saved.score

  const count = series ? targets(scope, study!, series, 0, saved).length : 0
  // Without a key or a model there is no question, also not later: the panel says why.
  if (offer && refusal) setOffer(false)
  // Asked when the image area has its focus and no other dialog is open.
  const offered =
    offer &&
    canAnalyze &&
    !toImage &&
    !touring &&
    !refusal &&
    !(notice || showKeys || help || showLocal || refused || showSettings)

  /** The images of the series that the model has chosen. */
  const plannedImages = planner.plan ? targets('ai', study!, series!, 0, saved, planner.plan) : []

  /** True if a run started: without a provider's key nothing is sent, and a dialog says so. */
  function analyze(chosen: Scope) {
    // The panel shows the list of series and where it goes.
    const listSeen = tab === 'Analyze' && scope === 'ai'
    setScope(chosen)
    if (!canAnalyze) return false
    if (refusal) {
      setRefused(refusal)
      return false
    }
    if (chosen === 'ai' && !planner.plan) {
      // A list does not leave for a provider before the user has seen it (ADR 0025).
      if (saved.provider !== 'ollama' && !listSeen) {
        setTab('Analyze')
        return false
      }
      chat.seen()
      writer.seen()
      analysis.seen()
      void planner.start(study!.series, asks())
      return false
    }
    const { index, voi } = screen.current
    const onScreen = new Set(series.instances)
    const images = targets(chosen, study!, series, index, saved, planner.plan).map((target) =>
      voi && onScreen.has(target.instance) ? { ...target, voi } : target,
    )
    setTab('Observations')
    chat.seen()
    writer.seen()
    const threshold = skips(chosen) ? saved.threshold : undefined
    void analysis.start({ images, ...asks(), ...patientFor(series.instances[0]!), context, measure: saved.measure, delay: saved.delay, threshold })
    return true
  }

  /** The typed question, and the image on the screen if its box is ticked. */
  function sendQuestion() {
    // The Chat tab sends only while nothing else runs.
    if (!series) return
    const { index, voi } = screen.current
    const image = chat.picture ? { instance: series.instances[index]!, voi } : undefined
    writer.seen()
    void chat.send({ question: chat.draft.trim(), ...asks(), ...patientFor(series.instances[0]!), image })
  }

  /** The text of an observation, and its image in the viewer. */
  function pick(index: number) {
    const { instance } = run!.observations[index]!
    analysis.pick(index)
    // Another study may be on the screen by now.
    const all = studies.flatMap((one) => one.series)
    setSelected(all.find((one) => one.instances.includes(instance))!.id)
    setGoto(instance)
  }

  function clearRecent() {
    void window.basira.clearRecent()
    setRecents([])
  }

  // After the dialogs have given the focus back to where it was.
  useEffect(() => {
    if (!toImage || notice) return
    setToImage(false)
    document.querySelector<HTMLElement>('.image')?.focus()
  })

  // A drop opens the files; it must never load them in place of the page.
  useEffect(() => {
    const over = (event: DragEvent) => event.preventDefault()
    function drop(event: DragEvent) {
      event.preventDefault()
      const files = [...(event.dataTransfer?.files ?? [])]
      // Not under the tour, which changes no study.
      if (files.length && !touring) load(() => window.basira.openDropped(files))
    }
    addEventListener('dragover', over)
    addEventListener('drop', drop)
    return () => {
      removeEventListener('dragover', over)
      removeEventListener('drop', drop)
    }
  })

  const openEntries: Entry[] = [
    { label: 'Open folder...', keys: 'Ctrl+O', run: openFolder },
    { label: 'Open DICOMDIR...', keys: 'Ctrl+Shift+O', run: openDicomdir },
    { label: 'Open sample study', run: openSamples },
  ]
  const recent: Entry = {
    label: 'Open recent',
    sub: recents.length
      ? [
          ...recents.map(({ id, name }) => ({
            id,
            label: name,
            run: () => load(() => window.basira.openRecent(id)),
          })),
          '-',
          { label: 'Clear list', run: clearRecent },
        ]
      : [],
  }
  const openList: Entry[] = [...openEntries, '-', recent]
  const openShortcuts = () => setShowKeys(true)
  const themeLabel = theme === 'dark' ? 'Light mode' : 'Dark mode'

  const menus: Record<string, Entry[]> = {
    File: [
      ...openEntries,
      recent,
      '-',
      { label: 'Close study', keys: 'Ctrl+W', run: series && closeStudy },
      '-',
      { label: 'Settings...', keys: 'Ctrl+,', run: () => setShowSettings(true) },
      '-',
      { label: 'Exit', keys: 'Ctrl+Q', run: () => void window.basira.exit() },
    ],
    View: [
      { label: themeLabel, keys: 'Ctrl+Shift+L', run: toggleTheme },
      { label: 'Start page', run: series && (() => setOnStart(true)) },
    ],
    Analyze: [
      {
        label: 'Start analysis',
        keys: 'Ctrl+Enter',
        run: canAnalyze ? () => analyze(scope) : undefined,
      },
      '-',
      ...(['image', 'sample', 'series', 'study'] as const).map((id) => ({
        label: scopes[id].menu,
        run: canAnalyze ? () => analyze(id) : undefined,
      })),
      { label: scopes.ai.menu, run: canAnalyze ? () => analyze('ai') : undefined },
      '-',
      { label: 'Stop analysis', keys: 'Ctrl+.', run: running ? analysis.stop : planner.running ? planner.stop : undefined },
      '-',
      {
        label: 'Add study context...',
        run: series && !onStart ? () => setShowContext(true) : undefined,
      },
      {
        label: 'Create summary',
        keys: 'Ctrl+Shift+S',
        run: canSummarize ? createSummary : undefined,
      },
    ],
    Help: [
      { label: 'Interactive tour', keys: 'F1', run: startTour },
      { label: 'Welcome and tutorial...', run: () => setWelcome(true) },
      { label: "What's new", run: () => setHelp('new') },
      { label: 'Open sample study', run: openSamples },
      { label: 'Keyboard shortcuts', keys: 'Ctrl+/', run: openShortcuts },
      '-',
      { label: 'About and terms', run: () => setHelp('about') },
    ],
  }
  const names = Object.keys(menus)

  function show(index: number, focus: boolean) {
    const at = (index + names.length) % names.length
    setCurrent(at)
    if (focus) setOpen({ name: names[at]!, focus: 'first' })
  }

  // A layout effect: a key pressed as soon as the menus show is not lost.
  useLayoutEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // An open dialog has the keyboard to itself.
      if (event.repeat || document.querySelector('dialog[open]')) return
      const letter = menuLetter(event)
      if (letter) {
        const index = names.findIndex((name) => name[0] === letter)
        if (index < 0) return
        event.preventDefault()
        show(index, true)
        return
      }
      const pressed = shortcut(event)
      // In a text field Ctrl+Enter belongs to the field.
      const typing = 'input:not([type=range]), textarea, [contenteditable]'
      if (pressed === 'Ctrl+Enter' && (event.target as Element).closest(typing)) return
      for (const entry of Object.values(menus).flat()) {
        if (entry === '-' || !pressed || entry.keys !== pressed || !entry.run) continue
        event.preventDefault()
        // The focused entry goes away with its menu: the focus goes to the menu's button.
        document.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus()
        setOpen(null)
        entry.run()
      }
    }
    function onPointerDown(event: PointerEvent) {
      if (!(event.target as Element).closest('.menu-anchor')) setOpen(null)
    }
    const onBlur = () => setOpen(null)
    addEventListener('keydown', onKeyDown)
    addEventListener('pointerdown', onPointerDown)
    addEventListener('blur', onBlur)
    return () => {
      removeEventListener('keydown', onKeyDown)
      removeEventListener('pointerdown', onPointerDown)
      removeEventListener('blur', onBlur)
    }
  })

  const status =
    reading !== null
      ? reading === 'samples'
        ? 'Preparing the sample studies'
        : `Reading files: ${reading}`
      : writer.running
        ? 'Generating summary...'
        : writer.told || (chat.told && !chat.running)
          ? 'Ready'
          : chat.running
            ? 'AI responding...'
            : planner.running
              ? PLANNING
            : series
              ? run?.told
                ? running
                  ? `${observed} of ${run.total} images processed`
                  : `Analysis ${{ done: 'finished', cancelled: 'cancelled', failed: 'failed' }[run.state as 'done']}`
                : `Loaded ${images} ${images === 1 ? 'image' : 'images'}`
              : 'Ready'
  // Gone for good with the next status.
  if (toured !== undefined && toured !== status) setToured(undefined)

  return (
    <>
      <nav className="menubar" role="menubar" aria-label="Main menu">
        {names.map((name, index) => (
          <Menu
            key={name}
            name={name}
            entries={menus[name]!}
            open={open}
            setOpen={(next) => {
              setCurrent(index)
              setOpen(next)
            }}
            onSide={(step) => {
              const to = (index + step + names.length) % names.length
              // Move along the bar; an open menu moves with the focus.
              const bar = document.querySelectorAll<HTMLElement>('.menubar > div > button')
              if (open) show(to, true)
              else bar[to]?.focus()
              setCurrent(to)
            }}
            className="menu-title"
            tabIndex={index === current ? 0 : -1}
          >
            <u>{name[0]}</u>
            {name.slice(1)}
          </Menu>
        ))}
      </nav>
      <header className="topbar">
        <h1>Basira</h1>
        <Menu
          name="Open"
          entries={openList}
          open={open}
          setOpen={setOpen}
          className="button open"
          hint="Open a folder, a DICOMDIR, the sample study or a recent study"
        >
          Open
        </Menu>
        <span className="study">
          {!study
            ? 'No study open'
            : sample
              ? 'Sample study · synthetic CT, X-ray and MRI'
              : study.description || 'Unnamed study'}
        </span>
        <button
          type="button"
          className="button model"
          {...tip(modelTip)}
          onClick={() => setShowSettings(true)}
        >
          {modelLabel}
        </button>
        <button
          type="button"
          className="button tour-button"
          {...tip('Take the interactive tour (F1)')}
          onClick={startTour}
        >
          Tour
        </button>
        <button
          type="button"
          className="button theme"
          {...tip(`Switch to the ${theme === 'dark' ? 'light' : 'dark'} appearance (Ctrl+Shift+L)`)}
          onClick={toggleTheme}
        >
          {themeLabel}
        </button>
      </header>
      {series && !onStart ? (
        <div className="workspace">
          <SeriesPanel
            studies={studies}
            selected={selected}
            onSelect={setSelected}
            window={`${saved.width}/${saved.center}`}
          />
          <Divider
            side="series"
            width={widths.series}
            onWidth={(series) => setWidths((all) => ({ ...all, series }))}
          />
          <Viewer
            series={series}
            settings={saved}
            tool={tool}
            onTool={setTool}
            measurements={measurements}
            onMeasurements={setMeasurements}
            goto={goto}
            onWent={() => setGoto(undefined)}
            onScreenImage={(index, voi) => {
              screen.current = { index, voi }
            }}
          />
          <Divider
            side="analyze"
            width={widths.analyze}
            onWidth={(analyze) => setWidths((all) => ({ ...all, analyze }))}
          />
          <AnalyzePanel
            settings={saved}
            onChoice={choose}
            models={models}
            onModels={readModels}
            hasKey={hasKey}
            onSettings={() => setShowSettings(true)}
            onLocalModels={() => setShowLocal(true)}
            tab={tab}
            onTab={setTab}
            scope={scope}
            onScope={setScope}
            count={count}
            upTo={skips(scope)}
            burned={burned(scope, study!, series)}
            noted={!!context}
            onContext={() => setShowContext(true)}
            onStart={() => {
              // The button goes away with its tab.
              if (analyze(scope)) document.getElementById('ai-tab-Observations')!.focus()
            }}
            onStop={() => {
              analysis.stop()
              document.getElementById(`ai-tab-${tab}`)!.focus()
            }}
            run={run}
            onPick={pick}
            chat={{ chat, patient: saved.patient, burned: !!series.burned, onSend: sendQuestion }}
            summary={{
              hint: noSummary,
              running: writer.running,
              exists: !!writer.summary,
              error: writer.error,
              onCreate: createSummary,
              onOpen: writer.open,
              patient: saved.patient,
            }}
            planning={planner.running}
            studySeries={study!.series}
            onStopPlan={() => {
              planner.stop()
              document.getElementById(`ai-tab-${tab}`)!.focus()
            }}
            onStopSummary={() => {
              writer.stop()
              document.getElementById(`ai-tab-${tab}`)!.focus()
            }}
          />
        </div>
      ) : (
        <StartPage
          onOpenFolder={openFolder}
          onOpenDicomdir={openDicomdir}
          onOpenSamples={openSamples}
          onShortcuts={openShortcuts}
          onTour={startTour}
          onReturn={
            series &&
            (() => {
              setToImage(true)
              setOnStart(false)
            })
          }
        />
      )}
      {reading !== null && (
        <Progress files={reading} onCancel={() => void window.basira.cancelOpen()} />
      )}
      {touring && (
        <Tour
          sample={sample}
          onAnalyze={() => setTab('Analyze')}
          onEnd={endTour}
        />
      )}
      {notice && <Message notice={notice} onClose={() => setNotice(null)} />}
      {showKeys && <Shortcuts onClose={() => setShowKeys(false)} />}
      {welcome && (
        <Welcome
          never={saved.toured}
          onClose={(never, then) => {
            if (never !== saved.toured) choose({ toured: never })
            setWelcome(false)
            if (then === 'tour') startTour()
            if (then === 'samples') openSamples()
          }}
        />
      )}
      {help && <Help page={help} onClose={() => setHelp(undefined)} />}
      {showLocal && (
        <LocalModels
          onUse={(name) => {
            choose({ local: name })
            setShowLocal(false)
          }}
          onClose={() => setShowLocal(false)}
        />
      )}
      {refused && <ProviderConfiguration text={refused} onClose={() => setRefused(undefined)} />}
      {showSettings && (
        <Settings
          settings={saved}
          theme={theme}
          onSave={(next, theme) => {
            keep(next)
            setSaved(next)
            setTheme(theme)
            setShowSettings(false)
          }}
          onClose={() => setShowSettings(false)}
        />
      )}
      {showContext && (
        <StudyContext
          context={context}
          onSave={(next) => {
            setContext(next)
            setShowContext(false)
          }}
          onClose={() => setShowContext(false)}
        />
      )}
      {writer.shown && writer.summary && (
        <SummaryWindow
          summary={writer.summary}
          onEdit={writer.edit}
          onSaved={writer.saved}
          onClose={writer.close}
        />
      )}
      {/* One question at a time: the one about leaving goes first. */}
      {replacing && !asked && (
        <ReplaceSummary onCancel={() => setReplacing(false)} onReplace={writeSummary} />
      )}
      {planner.error && <PlanError text={planner.error} onClose={planner.close} />}
      {planner.plan && !asked && (
        <PlanQuestion
          plan={planner.plan}
          patient={saved.patient}
          images={`${skips('ai') ? 'Up to ' : ''}${plannedImages.length} ${plannedImages.length === 1 ? 'image' : 'images'}`}
          {...to}
          onClose={planner.close}
          onStart={() => {
            planner.close()
            analyze('ai')
            // After the dialog has given the focus back to a button that goes away with its tab.
            setTimeout(() => document.getElementById('ai-tab-Observations')?.focus())
          }}
        />
      )}
      {offered && (
        <AnalyzeQuestion
          images={`${skips(scope) ? 'Up to ' : ''}${count} ${count === 1 ? 'image' : 'images'}`}
          {...to}
          burned={burned(scope, study!, series!)}
          patient={saved.patient}
          onClose={() => setOffer(false)}
          onStart={() => {
            setOffer(false)
            analyze(scope)
          }}
        />
      )}
      {asked && (
        <Unsaved
          measurements={measured}
          observations={observed}
          running={running}
          questions={questions}
          summary={summary}
          onCancel={() => setAsked(undefined)}
          onDiscard={() => {
            setAsked(undefined)
            asked()
          }}
        />
      )}
      <footer className="statusbar">
        <span role="status">{toured === status ? TOUR_ENDED : status}</span>
        <span className="count">Observations: {observed}</span>
        <strong>{NOTICE}</strong>
      </footer>
      <Tooltip />
    </>
  )
}
