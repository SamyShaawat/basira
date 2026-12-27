// The cloud providers and their models. The first model of each is the recommended one.
// Ids were checked against each provider's documentation (docs/slices/R5-1-providers.md).

export const providers = [
  {
    id: 'openai',
    name: 'OpenAI',
    models: [
      { id: 'gpt-6.2-sol', name: 'GPT-6.2 Sol (recommended)' },
      { id: 'gpt-6.3-astra', name: 'GPT-6.3 Astra' },
      { id: 'gpt-6-luna', name: 'GPT-6 Luna' },
    ],
  },
  {
    id: 'gemini',
    name: 'Gemini',
    models: [
      { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash (recommended)' },
      { id: 'gemini-4-carbon', name: 'Gemini Carbon' },
      { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite' },
    ],
  },
  {
    id: 'claude',
    name: 'Claude',
    models: [
      { id: 'claude-sonnet-5-6', name: 'Claude Sonnet 5.6 (recommended)' },
      { id: 'claude-opus-5-6', name: 'Claude Opus 5.6' },
      { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5' },
    ],
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    models: [
      { id: 'openai/gpt-6.2-sol', name: 'GPT-6.2 Sol (OpenRouter)' },
      { id: 'anthropic/claude-sonnet-5.6', name: 'Claude Sonnet 5.6 (OpenRouter)' },
      { id: 'google/gemini-3.8-flash', name: 'Gemini 3.8 Flash (OpenRouter)' },
    ],
  },
] as const

export type ProviderId = (typeof providers)[number]['id']
export const providerIds: readonly ProviderId[] = providers.map(({ id }) => id)

/** A key as it is kept and sent: trimmed, 1 to 512 printable ASCII characters. */
export function keyText(value: unknown): string | undefined {
  const key = typeof value === 'string' ? value.trim() : ''
  return /^[\x20-\x7e]{1,512}$/.test(key) ? key : undefined
}
