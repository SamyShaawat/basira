// The playback bar under the image.
import { tip } from './Tooltip'
import type { Playback } from './usePlayback'

type Props = Pick<Playback, 'playing' | 'toggle' | 'current' | 'move'> & {
  images: number
  /** The window of the image, in words. */
  windowText: string | false
}

export function PlaybackBar({ playing, toggle, current, move, images, windowText }: Props) {
  return (
    <div className="bar" role="group" aria-label="Playback">
      <button
        type="button"
        className="button play"
        {...tip(playing ? 'Pause the movie (Space)' : 'Play the images as a movie (Space)')}
        aria-disabled={images < 2}
        disabled={images < 2}
        onClick={toggle}
      >
        {playing ? 'Pause' : 'Play'}
      </button>
      {/* aria-disabled: at an end the button keeps the focus, and a press changes nothing. */}
      <button
        type="button"
        className="button"
        aria-disabled={current === 0}
        {...tip('Previous image (Up arrow or mouse wheel)')}
        disabled={images < 2}
        onClick={() => move((i) => i - 1)}
      >
        Previous
      </button>
      <input
        type="range"
        aria-label="Image"
        min={1}
        max={images}
        value={current + 1}
        disabled={images < 2}
        onChange={(event) => {
          const value = Number(event.target.value)
          move(() => value - 1)
        }}
      />
      <button
        type="button"
        className="button"
        aria-disabled={current === images - 1}
        {...tip('Next image (Down arrow or mouse wheel)')}
        disabled={images < 2}
        onClick={() => move((i) => i + 1)}
      >
        Next
      </button>
      <span className="window">{windowText}</span>
      <span>
        Image {current + 1} of {images}
      </span>
    </div>
  )
}
