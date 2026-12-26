import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { windowTitle } from '../core/title'

const title = windowTitle('AI DICOM Reader')
document.title = title

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <main>
      <h1>{title}</h1>
      <p>Not for diagnostic use</p>
    </main>
  </StrictMode>,
)
