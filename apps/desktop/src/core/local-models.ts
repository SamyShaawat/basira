// The models of the user's own Ollama: the ones Basira offers for download, and which names it
// takes at all. A model of Ollama's own cloud is not taken: study data goes to a cloud only through the
// providers Basira names (ADR 0020).
import { MODEL_ID } from './providers'

/** The only address Basira talks to Ollama at. No setting changes it. */
export const OLLAMA_ADDRESS = 'http://127.0.0.1:11434'
export const OLLAMA_DOWNLOAD = 'https://ollama.com/download'

/** `hint` is shown with the size in the Model lists, as recorded. */
const model = (id: string, name: string, size: string, advice: string, hint?: string) => ({
  id,
  name,
  size,
  advice,
  hint,
})
const large = 'Larger and slower. Better with 16 GB of memory.'

// Each reads images, as Ollama's library said on 2026-12-28. The first three texts are recorded,
// the rest are our estimates from the size.
export const catalogue = [
  model('qwen3.5:2b', 'Qwen 3.5 2B', '2.7 GB', 'Small and dependable. Works on most PCs with 8 GB of memory.'),
  model('lfm3-vl:2b', 'LFM3-VL 2B', '1.5 GB', 'The smallest and quickest choice, built for on-device image questions.', 'smallest'),
  model('qwen3.5:4b', 'Qwen 3.5 4B', '3.3 GB', 'More detail than 2B on similar hardware.'),
  model('gemma4:e2b', 'Gemma 4 E2B', '4.6 GB', 'A medium download. 8 GB of memory may be tight.'),
  model('ministral-3:8b', 'Ministral 3 8B', '6.0 GB', large),
  model('gemma4:e4b', 'Gemma 4 E4B', '6.6 GB', large),
  model('qwen3.5:9b', 'Qwen 3.5 9B', '6.6 GB', large),
  model('nemotron-3.5-bolt:e4b', 'Nemotron 3.5 Bolt E4B', '7.9 GB', large),
  model('gemma4:12b', 'Gemma 4 12B', '8.0 GB', large),
  model('qwen3.8:27b', 'Qwen 3.8 27B', '17.7 GB', 'For a PC with a large graphics card.', 'graphics card'),
  model('qwen3-vl:8b', 'Qwen3-VL 8B', '6.2 GB', large),
  model('llama3.2-vision:11b', 'Llama 3.2 Vision 11B', '7.8 GB', large),
] as const

/** A name that Ollama gives to a model it runs in its own cloud. */
export const cloudName = (id: string) => /[:-]cloud$/i.test(id)

/** A name Basira takes for a model on this PC. */
export const localName = (value: unknown): value is string =>
  typeof value === 'string' && MODEL_ID.test(value) && !cloudName(value)
