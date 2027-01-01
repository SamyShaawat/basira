// The open study: the series list, the viewer and, beside them, the panel that is passed in.
import type { ComponentProps, Dispatch, ReactNode, SetStateAction } from 'react'
import { Divider, type Widths } from './Divider'
import { SeriesPanel } from './SeriesPanel'
import { Viewer } from './Viewer'

type Props = ComponentProps<typeof Viewer> &
  Pick<ComponentProps<typeof SeriesPanel>, 'studies' | 'selected' | 'onSelect'> & {
    widths: Widths
    setWidths: Dispatch<SetStateAction<Widths>>
    children: ReactNode
  }

export function Workspace(props: Props) {
  const { studies, selected, onSelect, widths, setWidths, children, ...viewer } = props
  return (
    <div className="workspace">
      <SeriesPanel
        studies={studies}
        selected={selected}
        onSelect={onSelect}
        window={`${viewer.settings.width}/${viewer.settings.center}`}
      />
      <Divider
        side="series"
        width={widths.series}
        onWidth={(series) => setWidths((all) => ({ ...all, series }))}
      />
      <Viewer {...viewer} />
      <Divider
        side="analyze"
        width={widths.analyze}
        onWidth={(analyze) => setWidths((all) => ({ ...all, analyze }))}
      />
      {children}
    </div>
  )
}
