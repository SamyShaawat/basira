// The tabs of the panel beside the viewer.
import { tabKeys } from './tabKeys'

const tabs = ['Analyze', 'Observations', 'Chat', 'Summary'] as const
export type Tab = (typeof tabs)[number]

type Props = {
  tab: Tab
  onTab: (tab: Tab) => void
  /** How many observations there are. */
  found: number | undefined
}

export function AiTabs({ tab, onTab, found }: Props) {
  return (
    // These keys move no image.
    <div role="tablist" aria-label="AI" onKeyDown={tabKeys(tabs, tab, onTab, 'ai-tab-')}>
      {tabs.map((title) => (
        <button
          key={title}
          id={`ai-tab-${title}`}
          type="button"
          role="tab"
          aria-selected={title === tab}
          aria-controls={title === tab ? 'ai-panel' : undefined}
          tabIndex={title === tab ? 0 : -1}
          onClick={() => onTab(title)}
        >
          {title === 'Observations' && found ? `Observations (${found})` : title}
        </button>
      ))}
    </div>
  )
}
