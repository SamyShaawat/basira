// The tool bar above the image.
import { type RefObject, useRef } from 'react'
import { tip } from './Tooltip'
import type { Playback } from './usePlayback'
import { AUTO, presets, tips, type Tool, tools } from './viewerTools'

type Props = Pick<Playback, 'shown' | 'chosen' | 'pick' | 'fit'> & {
  tool: Tool
  onTool: (tool: Tool) => void
  modality: string
  onClear: () => void
  /** The image area, which takes the keys back from the preset list. */
  area: RefObject<HTMLDivElement | null>
}

export function ViewerBar(props: Props) {
  const { tool, onTool, modality, shown, chosen, pick, fit, onClear, area } = props
  // The mouse was used on the preset list: its choice gives the keys back to the image.
  const byMouse = useRef(false)

  return (
    <div className="bar" role="group" aria-label="Image tools">
      {tools.map((name) => (
        <button
          key={name}
          type="button"
          className="button"
          aria-pressed={name === tool}
          {...tip(tips[name])}
          // The focus stays where it is, so that the keys go on working.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onTool(name)}
        >
          {name}
        </button>
      ))}
      <span className="divider" />
      <select
        className="button preset"
        aria-label="Window preset"
        {...tip('Contrast preset')}
        disabled={!shown}
        value={chosen?.name ?? 'Image default'}
        onPointerDown={() => (byMouse.current = true)}
        onKeyDown={() => (byMouse.current = false)}
        onChange={(event) => {
          pick(event.target.value)
          if (byMouse.current) area.current!.focus()
        }}
      >
        <option>Image default</option>
        {modality === 'CT' && presets.map(([name]) => <option key={name}>{name}</option>)}
        <option>{AUTO}</option>
        {/* A state, not a choice. */}
        {chosen?.name === 'Custom' && (
          <option value="Custom" disabled hidden>
            Custom
          </option>
        )}
      </select>
      <button
        type="button"
        className="button fit"
        {...tip('Fit the image to the window and restore its contrast (F)')}
        disabled={!shown}
        onMouseDown={(event) => event.preventDefault()}
        onClick={fit}
      >
        Fit
      </button>
      {/* Active without a drawing too, as recorded. aria-disabled: it keeps the focus. */}
      <button
        type="button"
        className="button"
        aria-disabled={!shown}
        {...tip('Remove the drawings on this image')}
        onMouseDown={(event) => event.preventDefault()}
        onClick={onClear}
      >
        Clear
      </button>
    </div>
  )
}
