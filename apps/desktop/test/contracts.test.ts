import type { components, paths } from 'contracts'
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

type Health = components['schemas']['Health']
type HealthResponse = paths['/health']['get']['responses'][200]['content']['application/json']

test('a typed health response has the fields the schema requires', () => {
  const health: HealthResponse = { status: 'ok', version: '1.2.3' } satisfies Health
  const schema = JSON.parse(
    readFileSync(new URL('../../../packages/contracts/openapi.json', import.meta.url), 'utf8'),
  )

  expect(Object.keys(health)).toEqual(schema.components.schemas.Health.required)
})

// Checked by `pnpm typecheck`: the types must reject what the server cannot send.
// @ts-expect-error status is the literal 'ok'
export const wrongValue: Health = { status: 'down', version: '1.2.3' }
// @ts-expect-error there is no such field
export const wrongField: Health = { status: 'ok', version: '1.2.3', uptime: 1 }
