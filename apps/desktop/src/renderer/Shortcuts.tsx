import { Dialog } from './Dialog'

// The keys that work now, in the order of the recorded list. A slice that makes a key
// work adds its line here, in that order; our own keys come last, but undo is with its tools.
const shortcuts = [
  ['Ctrl+O', 'Open a folder'],
  ['Ctrl+Shift+O', 'Open a DICOMDIR'],
  ['Ctrl+W', 'Close the study'],
  ['Mouse wheel, Up, Down', 'Previous or next image'],
  ['Home, End', 'First or last image'],
  ['Ctrl + mouse wheel', 'Zoom in or out'],
  ['F', 'Fit the image to the window'],
  ['Esc', 'Select tool'],
  ['P', 'Pan the image'],
  ['R', 'Measure an oval region (ROI)'],
  ['Space', 'Play or pause the images'],
  ['M', 'Measure a distance'],
  ['A', 'Measure an angle'],
  ['Ctrl+Z, Ctrl+Y', 'Undo or redo a measurement'],
  ['C', 'Drag to adjust contrast'],
  ['Ctrl+Enter', 'Start the analysis'],
  ['Ctrl+.', 'Stop the analysis'],
  ['Ctrl+Shift+S', 'Create a summary'],
  ['1 to 5', 'CT presets: soft tissue, lung, bone, brain, liver'],
  ['Ctrl+,', 'Settings'],
  ['Ctrl+Shift+L', 'Switch light or dark mode'],
  ['F1', 'Interactive tour'],
  ['Ctrl+/', 'Keyboard shortcuts'],
  ['Ctrl+Q', 'Exit the application'],
] as const

export function Shortcuts({ onClose }: { onClose: () => void }) {
  return (
    <Dialog
      title="Keyboard shortcuts"
      onClose={onClose}
      actions={
        <button type="button" className="button primary" onClick={onClose}>
          Close
        </button>
      }
    >
      {/* Focusable so that the keyboard can scroll it. */}
      <div className="shortcuts" tabIndex={0}>
        <table aria-label="Keyboard shortcuts">
          <tbody>
            {shortcuts.map(([keys, text]) => (
              <tr key={keys}>
                <th scope="row">
                  <kbd>{keys}</kbd>
                </th>
                <td>{text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Dialog>
  )
}
