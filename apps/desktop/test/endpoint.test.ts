import { expect, it } from 'vitest'
import { boundKey, endpoint, keyFor, nearby, readChoice } from '../src/core/endpoint'
import { parseSettings } from '../src/core/settings'
import { analysisRequest } from '../src/main/assistant'

it.each([
  ['http://127.0.0.1:1234/v1/', 'http://127.0.0.1:1234/v1'],
  [' http://localhost:8000 ', 'http://localhost:8000'],
  ['https://10.1.2.3/v1', 'https://10.1.2.3/v1'],
  ['http://172.31.0.1/v1', 'http://172.31.0.1/v1'],
  ['http://192.168.1.5:80/v1', 'http://192.168.1.5/v1'],
  ['http://[::1]:5/v1', 'http://[::1]:5/v1'],
  ['http://[fd12::1]/v1', 'http://[fd12::1]/v1'],
])('takes the near server %s', (typed, kept) => {
  expect(endpoint(typed)).toBe(kept)
  expect(nearby(new URL(kept))).toBe(true)
})

it.each([
  'https://example.com/v1',
  'https://llm.example.org:8443/openai/v1',
  'https://8.8.8.8/v1',
  'https://[2001:db8::1]/v1',
])('takes %s, which is not near', (typed) => {
  expect(endpoint(typed)).toBe(typed)
  expect(nearby(new URL(typed))).toBe(false)
})

it.each([
  '',
  'x',
  'http://example.com/v1',
  'http://localhost.example.com/v1',
  'http://10.example.com/v1',
  'http://8.8.8.8/v1',
  'http://172.32.0.1/v1',
  'http://192.169.1.1/v1',
  'http://169.254.1.1/v1',
  'http://0.0.0.0/v1',
  'http://[2001:db8::1]/v1',
  'http://[::ffff:8.8.8.8]/v1',
  'http://user:pass@127.0.0.1/v1',
  'http://127.0.0.1/v1?a=b',
  'http://127.0.0.1/v1#a',
  'file:///127.0.0.1/v1',
  'ws://127.0.0.1/v1',
  'https://user@example.com/v1',
  'https://example.com/v1?key=a',
  `http://127.0.0.1/${'x'.repeat(300)}`,
])('refuses %s', (typed) => {
  expect(endpoint(typed)).toBeUndefined()
})

it('reads a choice only in the form in which it is kept', () => {
  expect(readChoice('a/b http://127.0.0.1:1/v1')).toEqual({ model: 'a/b', url: 'http://127.0.0.1:1/v1' })
  for (const wrong of [
    undefined,
    'a',
    'a ',
    'a http://127.0.0.1:1/v1/',
    'a http://example.com/v1',
    'a http://127.0.0.1:1/v1 b',
    '=a http://127.0.0.1:1/v1',
  ])
    expect(readChoice(wrong), wrong).toBeUndefined()
})

it('checks the server in a request of the page', () => {
  const request = {
    provider: 'custom',
    model: 'a http://127.0.0.1:1/v1',
    image: Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]),
    depth: 'fast',
    tokens: 300,
    context: '',
  }
  expect(analysisRequest(request)).toBe(true)
  expect(analysisRequest({ ...request, model: 'a http://example.com/v1' })).toBe(false)
  expect(analysisRequest({ ...request, provider: 'openai' })).toBe(false)
})

it('drops stored models with a wrong server, and chooses one that is there', () => {
  const own = { provider: 'custom', name: 'Own', model: 'a', url: 'http://127.0.0.1:1/v1' }
  const read = parseSettings(
    JSON.stringify({
      custom: [
        { ...own, url: 'http://example.com/v1' },
        { ...own, url: undefined },
        { provider: 'openai', name: 'x', model: 'x', url: own.url },
        own,
        own,
      ],
      endpoint: 'gone http://127.0.0.1:1/v1',
    }),
  )
  expect(read.custom).toEqual([own])
  expect(read.endpoint).toBe('a http://127.0.0.1:1/v1')
  expect(parseSettings('{"endpoint":"a http://127.0.0.1:1/v1"}').endpoint).toBe('')
})

it('gives a sealed key to the origin it was saved for, and to no other', () => {
  const sealed = boundKey('https://example.com/v1', 'not a real key')
  expect(keyFor(sealed, 'https://example.com/other/path')).toBe('not a real key')
  for (const other of [
    'https://example.org/v1',
    'https://sub.example.com/v1',
    'https://example.com.evil.test/v1',
    'https://example.com:444/v1',
    'https://example.co/v1',
    'http://127.0.0.1/v1',
  ])
    expect(keyFor(sealed, other), other).toBeUndefined()
  for (const damaged of [undefined, '', 'https://example.com', 'https://example.com ', 'key'])
    expect(keyFor(damaged, 'https://example.com/v1'), damaged).toBeUndefined()
  // The longest key there is, behind a long origin.
  const url = `https://${'a'.repeat(60)}.example.com/v1`
  expect(keyFor(boundKey(url, 'k'.repeat(512)), url)).toBe('k'.repeat(512))
})
