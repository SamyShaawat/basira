export type Config = { orchestrator?: URL; identityProvider?: URL }

const loopback = new Set(['127.0.0.1', 'localhost', '[::1]'])

function server(env: NodeJS.ProcessEnv, name: string): URL | undefined {
  const value = env[name]
  if (!value) return undefined
  const url = URL.canParse(value) ? new URL(value) : undefined
  const secure =
    url?.protocol === 'https:' || (url?.protocol === 'http:' && loopback.has(url.hostname))
  // The message names the variable only: the value may hold a password.
  if (!url || !secure || url.username || url.password)
    throw new Error(`${name} must be an https URL (http only on loopback) without credentials`)
  return url
}

export function readConfig(env: NodeJS.ProcessEnv): Config {
  return {
    orchestrator: server(env, 'BASEERAH_ORCHESTRATOR_URL'),
    identityProvider: server(env, 'BASEERAH_IDENTITY_PROVIDER_URL'),
  }
}
