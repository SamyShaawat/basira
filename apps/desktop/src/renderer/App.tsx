import { useState } from 'react'
import type { Settings as Values } from '../core/settings'
import { AnalysisDialogs } from './AnalysisDialogs'
import { Bars } from './Bars'
import { Message, Progress, Unsaved } from './Dialog'
import { HelpDialogs } from './HelpDialogs'
import { MainArea } from './MainArea'
import { NOTICE } from './notice'
import { SetupDialogs } from './SetupDialogs'
import { SignInScreens } from './SignInDialog'
import { statusText } from './status'
import { keep, settings } from './stored'
import { useTheme } from './theme'
import { Tooltip } from './Tooltip'
import { Tour } from './Tour'
import { useDialogs } from './useDialogs'
import { Locked } from './useModal'
import { useSignIn } from './useSignIn'
import { useFileDrop, useImageFocus } from './useStudies'
import { useStudyWork } from './useStudyWork'
import { useTour } from './useTour'

export function App() {
  const [theme, setTheme] = useTheme()
  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark')
  const [saved, setSaved] = useState(settings)
  const dialogs = useDialogs(saved.toured)

  function store(next: Values) {
    keep(next)
    setSaved(next)
  }
  /** Stored at once: the panel and Local models have no Save. */
  const choose = (change: Partial<Values>) => store({ ...saved, ...change })

  const held = useStudyWork(saved, dialogs.showSettings)
  const { work, model, unsaved, page, analyzing } = held
  const { run } = work.analysis
  const { series, notice } = page
  const tour = useTour({
    open: !!series,
    onStart: page.onStart,
    setOnStart: page.setOnStart,
    tab: analyzing.tab,
    setTab: analyzing.setTab,
    busy: page.busy,
    load: page.load,
    onSeen: () => choose({ toured: true }),
    status: statusText({
      reading: page.reading,
      writer: work.writer,
      chat: work.chat,
      planning: work.planner.running,
      series,
      run,
    }),
  })
  const signIn = useSignIn(page, unsaved.guard, tour.status)
  useImageFocus(page.toImage, notice, () => page.setToImage(false))
  // Not under the tour, which changes no study, and not behind the lock.
  useFileDrop(page.load, tour.touring || signIn.locked)

  // Asked when the image area has its focus and no other dialog is open.
  const offered =
    analyzing.offering &&
    !page.toImage &&
    !tour.touring &&
    !(notice || dialogs.showKeys || dialogs.help || dialogs.showLocal || analyzing.refused || dialogs.showSettings)

  return (
    <>
      <Locked.Provider value={signIn.locked}>
        <div className="app" inert={signIn.locked}>
          <Bars
            {...held}
            dialogs={dialogs}
            theme={theme}
            toggleTheme={toggleTheme}
            onTour={tour.start}
            account={signIn}
          />
          <MainArea
            {...held}
            dialogs={dialogs}
            settings={saved}
            onChoice={choose}
            onTour={tour.start}
            account={signIn}
          />
          {page.reading !== null && (
            <Progress files={page.reading} onCancel={() => void window.basira.cancelOpen()} />
          )}
          {tour.touring && (
            <Tour sample={page.sample} onAnalyze={() => analyzing.setTab('Analyze')} onEnd={tour.end} />
          )}
          {notice && <Message notice={notice} onClose={() => page.setNotice(null)} />}
          <HelpDialogs
            dialogs={dialogs}
            never={saved.toured}
            onNever={(toured) => choose({ toured })}
            onTour={tour.start}
            onSamples={page.openSamples}
          />
          <SetupDialogs
            dialogs={dialogs}
            settings={saved}
            theme={theme}
            onSave={(next, theme) => {
              store(next)
              setTheme(theme)
            }}
            onUse={(local) => choose({ local })}
            refused={analyzing.refused}
            onCloseRefused={() => analyzing.setRefused(undefined)}
          />
          <AnalysisDialogs
            writer={work.writer}
            planner={work.planner}
            analyzing={analyzing}
            to={model.to}
            settings={saved}
            study={page.study}
            series={series}
            offered={offered}
            leaving={!!unsaved.question}
          />
          {unsaved.question && <Unsaved {...unsaved.question} />}
          <footer className="statusbar">
            <span role="status">{signIn.status}</span>
            <span className="count">Observations: {run?.observations.length ?? 0}</span>
            <strong>{NOTICE}</strong>
          </footer>
        </div>
      </Locked.Provider>
      <SignInScreens signIn={signIn} />
      <Tooltip />
    </>
  )
}
